import "server-only";
import { z } from "zod";
import { AuthError } from "./auth";
import { fieldErrors } from "@/lib/validation";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (error: string, fe?: Record<string, string>): ActionResult<never> => ({
  ok: false,
  error,
  ...(fe ? { fieldErrors: fe } : {}),
});

/** Domain error with a stable, user-presentable error key (translated client-side). */
export class AppError extends Error {
  constructor(
    public code: string,
    public status = 400,
  ) {
    super(code);
  }
}

/**
 * Wraps a server action body: converts thrown validation/auth/domain errors into
 * ActionResult failures and logs unexpected errors without leaking internals.
 */
export async function action<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return ok(await fn());
  } catch (e) {
    if (isNextControlFlow(e)) throw e;
    if (e instanceof z.ZodError) return fail("validation", fieldErrors(e));
    if (e instanceof AuthError) return fail(e.code === "unauthorized" ? "unauthorized" : "forbidden");
    if (e instanceof AppError) return fail(e.code);
    console.error("[action] unexpected error", e instanceof Error ? e.message : e);
    return fail("unknownError");
  }
}

function isNextControlFlow(e: unknown): boolean {
  const digest = (e as { digest?: unknown })?.digest;
  return typeof digest === "string" && (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR"));
}
