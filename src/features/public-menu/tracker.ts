"use client";

import type { EventType } from "@/lib/supabase/database.types";

/**
 * Privacy-conscious analytics client.
 * - visitor_id: random UUID in localStorage (no fingerprinting, no cookies, no PII)
 * - session_id: random UUID in sessionStorage
 * Events are batched and sent with sendBeacon so they survive page unloads.
 */

export type TrackEvent = {
  type: EventType;
  product_id?: string;
  category_id?: string;
  query?: string;
};

type Context = {
  restaurantId: string;
  locale: "ar" | "en";
  source: "qr" | "direct" | "share" | "referral";
};

const VISITOR_KEY = "tastly:vid";
const SESSION_KEY = "tastly:sid";

function storageId(storage: Storage | undefined, key: string): string {
  try {
    if (!storage) return crypto.randomUUID();
    let id = storage.getItem(key);
    if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
      id = crypto.randomUUID();
      storage.setItem(key, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

function device(): "mobile" | "tablet" | "desktop" {
  const w = window.innerWidth;
  if (w < 640) return "mobile";
  if (w < 1024) return "tablet";
  return "desktop";
}

export function detectSource(search: URLSearchParams, referrer: string): Context["source"] {
  const src = search.get("src");
  if (src === "qr") return "qr";
  if (src === "share") return "share";
  if (referrer) {
    try {
      if (new URL(referrer).host !== window.location.host) return "referral";
    } catch {
      /* ignore */
    }
  }
  return "direct";
}

export function createTracker(ctx: Context) {
  const visitor_id = storageId(typeof localStorage === "undefined" ? undefined : localStorage, VISITOR_KEY);
  const session_id = storageId(typeof sessionStorage === "undefined" ? undefined : sessionStorage, SESSION_KEY);
  const queue: TrackEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  const recent = new Map<string, number>();

  function flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    if (queue.length === 0) return;
    const body = JSON.stringify({
      restaurant_id: ctx.restaurantId,
      visitor_id,
      session_id,
      source: ctx.source,
      locale: ctx.locale,
      device: device(),
      events: queue.splice(0, 25),
    });
    const blob = new Blob([body], { type: "application/json" });
    const sent = typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/events", blob);
    if (!sent) {
      fetch("/api/events", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(
        () => {},
      );
    }
    if (queue.length) flush();
  }

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }

  return {
    ids: { visitor_id, session_id },
    track(event: TrackEvent, opts?: { dedupeMs?: number }) {
      const key = `${event.type}:${event.product_id ?? ""}:${event.category_id ?? ""}:${event.query ?? ""}`;
      const now = Date.now();
      const dedupe = opts?.dedupeMs ?? 0;
      if (dedupe && (recent.get(key) ?? 0) > now - dedupe) return;
      recent.set(key, now);
      queue.push({ ...event, query: event.query?.slice(0, 100) });
      if (queue.length >= 10) flush();
      else if (!timer) timer = setTimeout(flush, 2000);
    },
    flush,
  };
}

export type Tracker = ReturnType<typeof createTracker>;
