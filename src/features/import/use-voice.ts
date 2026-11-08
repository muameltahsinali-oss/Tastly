"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Voice capture with two local-first engines:
 * 1. "live": the browser's SpeechRecognition (Chrome/Edge/Safari) — live interim text.
 * 2. "local": MediaRecorder + on-device Whisper in a Web Worker (any modern browser).
 * Falls back from live → local automatically when live recognition is unavailable or fails.
 */

export type VoiceEngine = "live" | "local";
export type VoiceStatus = "idle" | "recording" | "loading-model" | "transcribing" | "error";
export type VoiceError = "mic_denied" | "mic_unavailable" | "unsupported" | "failed";

type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognition(): (new () => SR) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

async function toMono16k(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (buf.numberOfChannels === 1) return buf.getChannelData(0);
    const a = buf.getChannelData(0);
    const b = buf.getChannelData(1);
    const out = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) out[i] = (a[i] + b[i]) / 2;
    return out;
  } finally {
    void ctx.close();
  }
}

export function useVoice(language: "ar" | "en") {
  const [engine, setEngine] = useState<VoiceEngine>(() => (getSpeechRecognition() ? "live" : "local"));
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [error, setError] = useState<VoiceError | null>(null);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [progress, setProgress] = useState(0);
  const [seconds, setSeconds] = useState(0);

  const rec = useRef<SR | null>(null);
  const media = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const worker = useRef<Worker | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopping = useRef(false);

  const cleanup = useCallback(() => {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  useEffect(() => () => {
    cleanup();
    rec.current?.abort();
    worker.current?.terminate();
  }, [cleanup]);

  const transcribeLocally = useCallback(
    async (blob: Blob) => {
      setStatus("transcribing");
      const audio = await toMono16k(blob);
      worker.current ??= new Worker(new URL("./whisper.worker.ts", import.meta.url), { type: "module" });
      const w = worker.current;
      await new Promise<void>((resolve) => {
        w.onmessage = (e: MessageEvent<{ type: string; progress?: number; text?: string; message?: string }>) => {
          if (e.data.type === "progress") {
            setStatus("loading-model");
            setProgress(e.data.progress ?? 0);
          } else if (e.data.type === "ready") {
            setStatus("transcribing");
          } else if (e.data.type === "result") {
            setFinalText((t) => [t, e.data.text ?? ""].filter(Boolean).join(" ").trim());
            setStatus("idle");
            resolve();
          } else if (e.data.type === "error") {
            setError("failed");
            setStatus("error");
            resolve();
          }
        };
        w.postMessage({ type: "transcribe", audio, language }, [audio.buffer]);
      });
    },
    [language],
  );

  const startLocal = useCallback(async () => {
    if (typeof MediaRecorder === "undefined") {
      setError("unsupported");
      setStatus("error");
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      const name = (e as DOMException)?.name;
      setError(name === "NotAllowedError" || name === "SecurityError" ? "mic_denied" : "mic_unavailable");
      setStatus("error");
      return;
    }
    chunks.current = [];
    const mr = new MediaRecorder(stream.current);
    media.current = mr;
    mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    mr.onstop = () => {
      cleanup();
      const blob = new Blob(chunks.current, { type: mr.mimeType });
      if (blob.size) void transcribeLocally(blob);
      else setStatus("idle");
    };
    mr.start(1000);
    setStatus("recording");
  }, [cleanup, transcribeLocally]);

  const startLive = useCallback(async () => {
    const Ctor = getSpeechRecognition();
    if (!Ctor) return startLocal();
    // Ask for the mic explicitly so permission errors are distinguishable.
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch (e) {
      const name = (e as DOMException)?.name;
      setError(name === "NotAllowedError" || name === "SecurityError" ? "mic_denied" : "mic_unavailable");
      setStatus("error");
      return;
    }
    const r = new Ctor();
    r.lang = language === "ar" ? "ar-IQ" : "en-US";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let live = "";
      let committed = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) committed += res[0].transcript;
        else live += res[0].transcript;
      }
      if (committed) setFinalText((t) => `${t} ${committed}`.trim());
      setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        // Service blocked (e.g. no network for cloud recognition): switch to on-device.
        setEngine("local");
        setError(e.error === "not-allowed" ? "mic_denied" : null);
        setStatus(e.error === "not-allowed" ? "error" : "idle");
      } else if (e.error === "network" || e.error === "language-not-supported") {
        setEngine("local");
        setStatus("idle");
      }
    };
    r.onend = () => {
      setInterim("");
      if (!stopping.current && rec.current === r) {
        // Chrome stops after silence; keep listening until the user presses stop.
        try {
          r.start();
          return;
        } catch {
          /* fallthrough */
        }
      }
      setStatus((s) => (s === "recording" ? "idle" : s));
    };
    rec.current = r;
    stopping.current = false;
    r.start();
    setStatus("recording");
  }, [language, startLocal]);

  const start = useCallback(async () => {
    setError(null);
    setSeconds(0);
    if (tick.current) clearInterval(tick.current);
    tick.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    if (engine === "live") await startLive();
    else await startLocal();
  }, [engine, startLive, startLocal]);

  const stop = useCallback(() => {
    stopping.current = true;
    if (tick.current) clearInterval(tick.current);
    if (rec.current) {
      rec.current.stop();
      rec.current = null;
      setStatus("idle");
    }
    if (media.current && media.current.state !== "inactive") media.current.stop();
    media.current = null;
  }, []);

  // Hard cap recordings at 3 minutes to bound cost and memory.
  useEffect(() => {
    if (status === "recording" && seconds >= 180) stop();
  }, [seconds, status, stop]);

  return {
    engine,
    setEngine,
    liveSupported: Boolean(getSpeechRecognition()),
    status,
    error,
    transcript: finalText,
    setTranscript: setFinalText,
    interim,
    progress,
    seconds,
    start,
    stop,
  };
}
