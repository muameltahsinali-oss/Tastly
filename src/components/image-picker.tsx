"use client";

/* eslint-disable @next/next/no-img-element -- local object URLs and Supabase public URLs */

import { useId, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/format";
import { cn } from "@/lib/utils";

export const ACCEPTED_IMAGES = "image/jpeg,image/png,image/webp";
export const MAX_IMAGE_MB = 8;

/**
 * Image input with preview. Holds the selected File in state; the parent reads it via
 * onChange and sends it with FormData. Validation is repeated on the server.
 */
export function ImagePicker({
  label,
  currentUrl,
  onChange,
  aspect = "square",
  className,
}: {
  label: string;
  currentUrl: string | null;
  onChange: (value: { file: File | null; removed: boolean }) => void;
  aspect?: "square" | "wide";
  className?: string;
}) {
  const { messages: m } = useI18n();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl);
  const [error, setError] = useState<string | null>(null);

  const [prevUrl, setPrevUrl] = useState(currentUrl);
  if (prevUrl !== currentUrl) {
    setPrevUrl(currentUrl);
    setPreview(currentUrl);
  }

  function pick(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!ACCEPTED_IMAGES.split(",").includes(file.type)) {
      setError(m.errors.uploadType);
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(fmt(m.errors.uploadSize, { max: MAX_IMAGE_MB }));
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    onChange({ file, removed: false });
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div
        className={cn(
          "group relative mt-1.5 flex items-center justify-center overflow-hidden rounded-lg border border-dashed border-line-strong bg-canvas transition-colors hover:border-brand",
          aspect === "square" ? "size-28" : "aspect-[16/7] w-full",
        )}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files[0]);
        }}
      >
        {preview ? (
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImagePlus className="size-6 text-muted" aria-hidden />
        )}
        <input
          ref={input}
          id={id}
          type="file"
          accept={ACCEPTED_IMAGES}
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>
      <div className="mt-1.5 flex items-center gap-3 text-xs">
        <button type="button" className="font-medium text-brand hover:underline" onClick={() => input.current?.click()}>
          {preview ? m.common.replace : m.common.upload}
        </button>
        {preview ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-muted hover:text-danger"
            onClick={() => {
              setPreview(null);
              if (input.current) input.current.value = "";
              onChange({ file: null, removed: true });
            }}
          >
            <Trash2 className="size-3" aria-hidden />
            {m.common.remove}
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
