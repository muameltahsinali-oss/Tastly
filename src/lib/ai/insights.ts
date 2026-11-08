import { z } from "zod";

/** AI business-insights contract + grounding verification (pure, unit tested). */

export const INSIGHTS_JSON_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    key_findings: { type: "array", maxItems: 5, items: { $ref: "#/$defs/point" } },
    opportunities: { type: "array", maxItems: 4, items: { $ref: "#/$defs/point" } },
    warnings: { type: "array", maxItems: 4, items: { $ref: "#/$defs/point" } },
    actions: {
      type: "array",
      maxItems: 5,
      items: {
        type: "object",
        properties: { title: { type: "string" }, detail: { type: "string" }, evidence: { type: "string" } },
        required: ["title", "detail", "evidence"],
      },
    },
    comparison: { type: "string", description: "empty string when comparison_available is false" },
  },
  required: ["summary", "key_findings", "opportunities", "warnings", "actions"],
  $defs: {
    point: {
      type: "object",
      properties: {
        text: { type: "string" },
        kind: { type: "string", enum: ["fact", "hypothesis"] },
        evidence: { type: "string", description: "the exact metrics from the input that support this" },
      },
      required: ["text", "kind", "evidence"],
    },
  },
} as const;

const point = z.object({
  text: z.string().min(1).max(400),
  kind: z.enum(["fact", "hypothesis"]),
  evidence: z.string().max(300).default(""),
});

export const insightReportSchema = z.object({
  summary: z.string().max(600),
  key_findings: z.array(point).max(5).default([]),
  opportunities: z.array(point).max(4).default([]),
  warnings: z.array(point).max(4).default([]),
  actions: z
    .array(z.object({ title: z.string().max(120), detail: z.string().max(400), evidence: z.string().max(300).default("") }))
    .max(5)
    .default([]),
  comparison: z.string().max(400).nullable().optional(),
});
export type InsightReport = z.infer<typeof insightReportSchema>;

const ARABIC_DIGITS = /[٠-٩]/g;

/** Every number appearing anywhere in the snapshot (and simple derived forms). */
export function snapshotNumbers(snapshot: unknown): Set<number> {
  const out = new Set<number>();
  const walk = (v: unknown) => {
    if (typeof v === "number" && Number.isFinite(v)) {
      out.add(v);
      out.add(Math.round(v));
      out.add(Math.round(v * 10) / 10);
    } else if (typeof v === "string") {
      for (const m of v.match(/\d+(?:\.\d+)?/g) ?? []) out.add(Number(m));
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(snapshot);
  return out;
}

export function numbersIn(text: string): number[] {
  const normalized = text.replace(ARABIC_DIGITS, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/(\d),(\d{3})/g, "$1$2");
  return (normalized.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/**
 * A claim is grounded when every number ≥ 2 it states exists in the snapshot,
 * allowing ±1 for rounding of percentages. Small numbers (0/1, list counts like
 * "3 products") are tolerated as they cannot be reliably verified against aggregates.
 */
export function isGrounded(text: string, known: Set<number>): boolean {
  const all = Array.from(known);
  return numbersIn(text)
    .filter((n) => n >= 2 && !(n >= 1990 && n <= 2100)) // ignore years in dates
    .every((n) => known.has(n) || all.some((k) => Math.abs(k - n) <= 1 && n <= 100));
}

/**
 * Removes or downgrades ungrounded statements. Facts with unverifiable numbers are
 * dropped (never shown as facts); counts how many were removed for transparency.
 */
export function verifyReport(report: InsightReport, snapshot: unknown, comparisonAvailable: boolean) {
  const known = snapshotNumbers(snapshot);
  let removed = 0;
  const keep = <T extends { text?: string; detail?: string; title?: string }>(items: T[]) =>
    items.filter((i) => {
      const ok = isGrounded([i.text, i.title, i.detail].filter(Boolean).join(" "), known);
      if (!ok) removed++;
      return ok;
    });
  const verified: InsightReport = {
    summary: isGrounded(report.summary, known) ? report.summary : "",
    key_findings: keep(report.key_findings),
    opportunities: keep(report.opportunities),
    warnings: keep(report.warnings),
    actions: keep(report.actions),
    comparison: comparisonAvailable && report.comparison && isGrounded(report.comparison, known) ? report.comparison : null,
  };
  if (!verified.summary && report.summary) removed++;
  return { report: verified, removed };
}
