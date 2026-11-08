"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { DateRange } from "@/lib/analytics";

/** Date-range control: one row above the charts; state lives in the URL. */
export function RangeFilter({ range }: { range: DateRange }) {
  const { messages: m } = useI18n();
  const a = m.analytics;
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [custom, setCustom] = useState(range.key === "custom");
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);

  const go = (qs: string) => start(() => router.push(`${pathname}?${qs}`, { scroll: false }));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-lg border border-line bg-surface p-1" role="group" aria-label={a.title}>
        {(["today", "d7", "d30", "custom"] as const).map((k) => {
          const active = k === "custom" ? custom : !custom && range.key === k;
          return (
            <button
              key={k}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (k === "custom") return setCustom(true);
                setCustom(false);
                go(`range=${k}`);
              }}
              className={cn("h-8 rounded-md px-3 text-sm font-medium", active ? "bg-ink text-white" : "text-ink-soft hover:bg-sunken")}
            >
              {a.ranges[k]}
            </button>
          );
        })}
      </div>
      {custom ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go(`range=custom&from=${from}&to=${to}`);
          }}
        >
          <label className="flex items-center gap-1.5 text-sm">
            {a.from}
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 rounded-md border border-line-strong bg-surface px-2 text-sm" />
          </label>
          <label className="flex items-center gap-1.5 text-sm">
            {a.to}
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-md border border-line-strong bg-surface px-2 text-sm" />
          </label>
          <Button type="submit" size="sm" variant="secondary">
            {a.apply}
          </Button>
        </form>
      ) : null}
      {pending ? <Loader2 className="size-4 animate-spin text-muted" aria-label={m.common.loading} /> : null}
    </div>
  );
}
