import "server-only";
import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { AppError } from "./result";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MEDIA_BUCKET = "menu-media";

type Sniffed = "jpeg" | "png" | "webp" | "gif" | "pdf" | null;

/** Identifies a file by its magic bytes. The client-declared MIME type is never trusted. */
export function sniffType(buf: Uint8Array): Sniffed {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  )
    return "webp";
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "gif";
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return "pdf";
  return null;
}

export type ImageKind = "logo" | "cover" | "product" | "category";

const PRESETS: Record<ImageKind, { width: number; height: number; fit: "cover" | "inside" }> = {
  logo: { width: 512, height: 512, fit: "inside" },
  cover: { width: 1920, height: 1080, fit: "inside" },
  product: { width: 1200, height: 1200, fit: "inside" },
  category: { width: 1200, height: 800, fit: "inside" },
};

/**
 * Validates and re-encodes an uploaded image to WebP. Re-encoding strips metadata
 * (EXIF/GPS) and neutralizes polyglot payloads; pixel limits prevent decompression bombs.
 */
export async function processImage(file: File, kind: ImageKind): Promise<Buffer> {
  if (!(file instanceof File) || file.size === 0) throw new AppError("uploadType");
  if (file.size > MAX_UPLOAD_BYTES) throw new AppError("uploadSize");
  const input = new Uint8Array(await file.arrayBuffer());
  const type = sniffType(input);
  if (type !== "jpeg" && type !== "png" && type !== "webp") throw new AppError("uploadType");
  const preset = PRESETS[kind];
  try {
    return await sharp(input, { limitInputPixels: 40_000_000, failOn: "error" })
      .rotate()
      .resize({ width: preset.width, height: preset.height, fit: preset.fit, withoutEnlargement: true })
      .webp({ quality: kind === "logo" ? 90 : 80 })
      .toBuffer();
  } catch {
    throw new AppError("uploadType");
  }
}

/** Uploads with the user's session client so Storage RLS enforces tenant ownership. */
export async function uploadImage(
  supabase: SupabaseClient<Database>,
  restaurantId: string,
  kind: ImageKind,
  data: Buffer,
): Promise<string> {
  const path = `${restaurantId}/${kind}/${crypto.randomUUID()}.webp`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, data, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    console.error("[media] upload failed", error.message);
    throw new AppError("unknownError", 500);
  }
  return path;
}

export async function removeImages(supabase: SupabaseClient<Database>, restaurantId: string, paths: (string | null | undefined)[]) {
  const owned = paths.filter((p): p is string => typeof p === "string" && p.startsWith(`${restaurantId}/`));
  if (owned.length === 0) return;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove(owned);
  if (error) console.warn("[media] cleanup failed", error.message);
}
