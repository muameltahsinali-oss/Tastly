"use client";

import { useRef, useState, useTransition } from "react";
import { FileText, ImageUp, Loader2, Mic, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import { Field, Select, Textarea } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import { cn } from "@/lib/utils";
import type { ReviewDraft } from "@/lib/ai/extraction";
import { describePhotoAction } from "@/server/actions/ai";
import { ReviewTable, withExistingCategories, type ExistingCategory } from "./review-table";
import { useVoice } from "./use-voice";

const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";
const MAX_TOTAL_MB = 10;

async function postExtract(body: FormData): Promise<{ draft?: ReviewDraft; error?: string }> {
  try {
    const res = await fetch("/api/ai/extract", { method: "POST", body });
    const json = (await res.json().catch(() => ({}))) as { draft?: ReviewDraft; error?: string };
    if (!res.ok) return { error: json.error ?? "aiFailed" };
    return json;
  } catch {
    return { error: "network" };
  }
}

export function ImportPanel({
  categories,
  currency,
  aiConfigured,
  defaultTab = "voice",
  onImported,
}: {
  categories: ExistingCategory[];
  currency: string;
  aiConfigured: boolean;
  defaultTab?: "voice" | "image";
  onImported?: (count: number) => void;
}) {
  const { messages: m } = useI18n();
  const [draft, setDraft] = useState<ReviewDraft | null>(null);

  if (!aiConfigured) return <Alert tone="warning">{m.errors.aiNotConfigured}</Alert>;

  if (draft) {
    return (
      <ReviewTable
        initial={withExistingCategories(draft, categories)}
        currency={currency}
        onCancel={() => setDraft(null)}
        onDone={(n) => {
          setDraft(null);
          onImported?.(n);
        }}
      />
    );
  }

  return (
    <Tabs defaultValue={defaultTab}>
      <TabsList>
        <TabsTrigger value="voice">
          <Mic className="size-4" aria-hidden />
          {m.import.tabVoice}
        </TabsTrigger>
        <TabsTrigger value="image">
          <ImageUp className="size-4" aria-hidden />
          {m.import.tabImage}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="voice" className="mt-5">
        <VoiceImport onDraft={setDraft} />
      </TabsContent>
      <TabsContent value="image" className="mt-5">
        <ImageImport onDraft={setDraft} />
      </TabsContent>
    </Tabs>
  );
}

function VoiceImport({ onDraft }: { onDraft: (d: ReviewDraft) => void }) {
  const { locale, messages: m } = useI18n();
  const v = m.import.voice;
  const [language, setLanguage] = useState<"ar" | "en">(locale);
  const voice = useVoice(language);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const recording = voice.status === "recording";
  const busy = voice.status === "transcribing" || voice.status === "loading-model";

  const extract = () =>
    start(async () => {
      setError(null);
      const fd = new FormData();
      fd.set("transcript", voice.transcript);
      const res = await postExtract(fd);
      if (res.error || !res.draft) setError(res.error ?? "aiFailed");
      else onDraft(res.draft);
    });

  const voiceError =
    voice.error === "mic_denied"
      ? v.micDenied
      : voice.error === "mic_unavailable"
        ? v.micUnavailable
        : voice.error === "unsupported"
          ? v.unsupported
          : voice.error
            ? m.common.unknownError
            : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="flex flex-col items-center rounded-xl border border-line bg-surface p-6 text-center">
        <h3 className="text-base font-semibold">{v.heading}</h3>
        <p className="mt-1 text-sm text-muted">{v.hint}</p>
        <button
          type="button"
          onClick={() => (recording ? voice.stop() : void voice.start())}
          disabled={busy || pending}
          aria-pressed={recording}
          aria-label={recording ? v.stop : v.start}
          className={cn(
            "mt-6 inline-flex size-24 items-center justify-center rounded-full text-white shadow-md transition-colors disabled:opacity-50",
            recording ? "animate-pulse-ring bg-danger" : "bg-brand hover:bg-brand-hover",
          )}
        >
          {recording ? <Square className="size-8" fill="currentColor" /> : <Mic className="size-10" />}
        </button>
        <p className="mt-3 h-5 text-sm font-medium" aria-live="polite">
          {recording ? `${v.recording} ${Math.floor(voice.seconds / 60)}:${String(voice.seconds % 60).padStart(2, "0")}` : null}
          {voice.status === "loading-model" ? fmt(v.loadingModel, { progress: voice.progress }) : null}
          {voice.status === "transcribing" ? v.transcribing : null}
        </p>
        <div className="mt-4 grid w-full gap-3 text-start">
          <Field label={v.language}>
            {(id) => (
              <Select id={id} value={language} onChange={(e) => setLanguage(e.target.value as "ar" | "en")} disabled={recording || busy}>
                <option value="ar">{m.common.arabic}</option>
                <option value="en">{m.common.english}</option>
              </Select>
            )}
          </Field>
          <div className="flex rounded-md border border-line bg-canvas p-0.5 text-xs" role="radiogroup">
            {(["live", "local"] as const).map((e) => (
              <button
                key={e}
                type="button"
                role="radio"
                aria-checked={voice.engine === e}
                disabled={recording || busy || (e === "live" && !voice.liveSupported)}
                onClick={() => voice.setEngine(e)}
                className={cn(
                  "flex-1 rounded px-2 py-1.5 font-medium disabled:opacity-40",
                  voice.engine === e ? "bg-surface shadow-xs" : "text-muted",
                )}
              >
                {e === "live" ? v.engineLive : v.engineLocal}
              </button>
            ))}
          </div>
          {!voice.liveSupported ? <p className="text-xs text-muted">{v.unsupported}</p> : null}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {voiceError ? <Alert tone="danger">{voiceError}</Alert> : null}
        {error ? <Alert tone="danger">{errorText(m, error)}</Alert> : null}
        <Field label={v.transcript} hint={v.transcriptHint}>
          {(id, d) => (
            <Textarea
              id={id}
              aria-describedby={d}
              rows={9}
              dir={language === "ar" ? "rtl" : "ltr"}
              value={voice.transcript + (voice.interim ? ` ${voice.interim}` : "")}
              onChange={(e) => voice.setTranscript(e.target.value)}
              readOnly={recording}
              placeholder={v.typeInstead}
              className="text-base"
            />
          )}
        </Field>
        <div className="flex justify-end">
          <Button onClick={extract} loading={pending} disabled={recording || busy || voice.transcript.trim().length < 3} size="lg">
            {pending ? v.extracting : v.extract}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ImageImport({ onDraft }: { onDraft: (d: ReviewDraft) => void }) {
  const { messages: m } = useI18n();
  const im = m.import.image;
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [singleDish, setSingleDish] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add(list: FileList | null) {
    if (!list) return;
    setError(null);
    const next = [...files, ...Array.from(list)].filter((f) => ACCEPT.split(",").includes(f.type));
    if (next.length !== files.length + list.length) setError("uploadType");
    const hasPdf = next.some((f) => f.type === "application/pdf");
    const limited = hasPdf ? next.filter((f) => f.type === "application/pdf").slice(0, 1) : next.slice(0, 5);
    if (limited.reduce((s, f) => s + f.size, 0) > MAX_TOTAL_MB * 1024 * 1024) {
      setError("uploadSize");
      return;
    }
    setFiles(limited);
  }

  function analyze() {
    start(async () => {
      setError(null);
      if (singleDish) {
        const fd = new FormData();
        fd.set("image", files[0]);
        const res = await describePhotoAction(fd);
        if (!res.ok) return setError(res.error);
        if (!res.data.is_food) return setError("aiFailed");
        onDraft({
          categories: [],
          notes: [],
          items: [
            {
              id: "photo-1",
              include: true,
              name_ar: res.data.name_ar || null,
              name_en: res.data.name_en || null,
              description_ar: res.data.description_ar || null,
              description_en: res.data.description_en || null,
              price: null,
              price_text: null,
              category_key: null,
              variants: [],
              tags: res.data.tags,
              confidence: res.data.confidence,
              issues: ["price_missing", ...(res.data.confidence === "low" ? (["low_confidence"] as const) : [])],
              duplicate_of: null,
              note: null,
            },
          ],
        });
        return;
      }
      const fd = new FormData();
      files.forEach((f) => fd.append("files", f));
      const res = await postExtract(fd);
      if (res.error || !res.draft) setError(res.error ?? "aiFailed");
      else onDraft(res.draft);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-line-strong bg-surface px-6 py-10 text-center transition-colors hover:border-brand"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
      >
        <ImageUp className="size-8 text-muted" aria-hidden />
        <h3 className="mt-3 text-base font-semibold">{im.heading}</h3>
        <p className="mt-1 max-w-md text-sm text-muted">{im.hint}</p>
        <Button variant="secondary" className="mt-4" onClick={() => input.current?.click()}>
          {im.choose}
        </Button>
        <input ref={input} type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => add(e.target.files)} />
        <p className="mt-3 text-xs text-muted">{im.pdfNote}</p>
      </div>
      {error ? <Alert tone="danger">{errorText(m, error)}</Alert> : null}
      {files.length ? (
        <ul className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-md border border-line bg-surface py-1.5 ps-3 pe-1.5 text-sm">
              <FileText className="size-4 text-muted" aria-hidden />
              <span className="max-w-48 truncate">{f.name}</span>
              <span className="text-xs text-muted">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
              <button
                type="button"
                className="inline-flex size-7 items-center justify-center rounded text-muted hover:text-danger"
                onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}
                aria-label={`${m.common.remove} ${f.name}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={singleDish}
            onChange={(e) => setSingleDish(e.target.checked)}
            disabled={files.length !== 1 || files[0]?.type === "application/pdf"}
            className="mt-0.5 size-4 accent-[var(--color-brand)]"
          />
          <span>
            {im.productPhoto}
            <span className="block text-xs text-muted">{im.productPhotoHint}</span>
          </span>
        </label>
        <Button onClick={analyze} disabled={!files.length || pending} size="lg">
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {im.analyzing}
            </>
          ) : (
            m.import.voice.extract
          )}
        </Button>
      </div>
      {pending ? (
        <p className="text-center text-sm text-muted" role="status">
          {im.analyzing}
        </p>
      ) : null}
    </div>
  );
}
