import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { assertRestaurant, AuthError } from "@/server/auth";
import { AppError } from "@/server/result";
import { getOwnerMenu } from "@/server/menu/owner";
import { extractFromFiles, extractFromTranscript } from "@/server/ai/features";
import { parseExtraction } from "@/lib/ai/extraction";
import { sniffType } from "@/server/media";

export const maxDuration = 120;

const MAX_TOTAL = 10 * 1024 * 1024;
const MAX_FILES = 5;

/**
 * POST multipart/form-data
 *   transcript: string            (voice import)
 *   files: File[]                 (image import: ≤5 images, or 1 PDF; ≤10 MB total)
 * Returns a ReviewDraft. Nothing is saved — the client shows a review table and
 * commits via importProductsAction.
 */
export async function POST(request: NextRequest) {
  try {
    const { user, restaurant } = await assertRestaurant();
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_TOTAL + 64 * 1024) return json({ error: "uploadSize" }, 413);

    const form = await request.formData();
    const transcript = form.get("transcript");
    const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);

    const menu = await getOwnerMenu(restaurant.id);
    const menuCtx = {
      currency: restaurant.currency,
      categories: menu.categories.map((c) => ({ name_ar: c.name_ar, name_en: c.name_en })),
    };
    const aiCtx = { userId: user.id, restaurantId: restaurant.id, plan: restaurant.plan, feature: "" };

    let result: { data: unknown };
    if (typeof transcript === "string" && transcript.trim()) {
      const text = z.string().trim().min(2).max(6000).parse(transcript);
      result = await extractFromTranscript(aiCtx, text, menuCtx);
    } else if (files.length) {
      result = await extractFromFiles(aiCtx, await prepareFiles(files), menuCtx);
    } else {
      return json({ error: "validation" }, 400);
    }

    const draft = parseExtraction(result.data, {
      currency: restaurant.currency,
      existingCategories: menu.categories,
      existingProducts: menu.products,
    });
    return json({ draft });
  } catch (e) {
    return errorResponse(e);
  }
}

async function prepareFiles(files: File[]) {
  if (files.length > MAX_FILES) throw new AppError("validation");
  const total = files.reduce((s, f) => s + f.size, 0);
  if (total > MAX_TOTAL) throw new AppError("uploadSize");
  const out: { mimeType: string; base64: string }[] = [];
  for (const f of files) {
    const buf = new Uint8Array(await f.arrayBuffer());
    const type = sniffType(buf);
    if (type === "pdf") {
      if (files.length > 1) throw new AppError("validation");
      out.push({ mimeType: "application/pdf", base64: Buffer.from(buf).toString("base64") });
    } else if (type === "jpeg" || type === "png" || type === "webp") {
      // Normalize: strip metadata, cap resolution (keeps text legible, cuts tokens/cost).
      const img = await sharp(buf, { limitInputPixels: 60_000_000 })
        .rotate()
        .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer()
        .catch(() => {
          throw new AppError("uploadType");
        });
      out.push({ mimeType: "image/jpeg", base64: img.toString("base64") });
    } else {
      throw new AppError("uploadType");
    }
  }
  return out;
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function errorResponse(e: unknown) {
  if (e instanceof AuthError) return json({ error: e.code === "unauthorized" ? "unauthorized" : "forbidden" }, e.code === "unauthorized" ? 401 : 403);
  if (e instanceof AppError) return json({ error: e.code }, e.status);
  if (e instanceof z.ZodError) return json({ error: "validation" }, 400);
  console.error("[api/ai/extract] unexpected", e instanceof Error ? e.message : e);
  return json({ error: "aiFailed" }, 500);
}
