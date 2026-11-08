/// <reference lib="webworker" />
/**
 * On-device speech-to-text fallback (Whisper via transformers.js, WASM/WebGPU).
 * Audio never leaves the browser. The model (~80 MB) is downloaded once and cached
 * by the browser Cache Storage.
 */
import { pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";

const MODEL = "onnx-community/whisper-base";
let asr: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

type InMsg = { type: "transcribe"; audio: Float32Array; language: "ar" | "en" };

function load() {
  asr ??= pipeline("automatic-speech-recognition", MODEL, {
    dtype: "q8",
    progress_callback: (p: { status: string; progress?: number }) => {
      if (p.status === "progress" && typeof p.progress === "number") {
        self.postMessage({ type: "progress", progress: Math.round(p.progress) });
      }
    },
  }) as Promise<AutomaticSpeechRecognitionPipeline>;
  return asr;
}

self.onmessage = async (e: MessageEvent<InMsg>) => {
  if (e.data.type !== "transcribe") return;
  try {
    const model = await load();
    self.postMessage({ type: "ready" });
    const out = await model(e.data.audio, {
      language: e.data.language === "ar" ? "arabic" : "english",
      task: "transcribe",
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    const text = Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text;
    self.postMessage({ type: "result", text: text.trim() });
  } catch (err) {
    self.postMessage({ type: "error", message: err instanceof Error ? err.message : "failed" });
  }
};
