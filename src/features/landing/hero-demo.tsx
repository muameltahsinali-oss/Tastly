"use client";

import { useMemo, useState } from "react";
import type { MenuTemplate } from "@/lib/supabase/database.types";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { TEMPLATES } from "@/features/templates/catalog";
import { MenuRenderer } from "@/features/templates/registry";
import { sampleMenu } from "@/features/templates/sample-menu";

/**
 * The hero is the product: a real, interactive menu (sample content, no analytics)
 * inside a phone frame, with the four designs switchable underneath.
 */
export function HeroDemo() {
  const { locale, messages: m } = useI18n();
  const [template, setTemplate] = useState<MenuTemplate>("heritage");
  const menu = useMemo(
    () => sampleMenu({ template, whatsapp_ordering: true, whatsapp: "9647700000000" }),
    [template],
  );
  return (
    <div className="flex flex-col items-center">
      <div className="relative rounded-[44px] bg-[#1d1410] p-2.5 shadow-[0_50px_90px_-30px_rgb(0_0_0/0.7)] ring-1 ring-white/15">
        <div className="absolute start-1/2 top-3 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-[#1d1410] rtl:translate-x-1/2" aria-hidden />
        <div
          key={template}
          className="h-[600px] w-[300px] overflow-y-auto overscroll-contain rounded-[36px] bg-white [transform:translateZ(0)] [scrollbar-width:none] motion-safe:animate-fade-in sm:h-[640px] sm:w-[320px]"
          aria-label={m.landing.demoNote}
          role="region"
        >
          <MenuRenderer menu={menu} template={template} locale={locale} strings={m.publicMenu} preview />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2" role="radiogroup" aria-label={m.landing.designs}>
        {TEMPLATES.map((t) => {
          const active = t.id === template;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTemplate(t.id)}
              className={cn(
                "flex items-center gap-2 rounded-full border py-1.5 ps-1.5 pe-3.5 text-sm transition-colors",
                active ? "border-white bg-white text-[#1d1410]" : "border-white/25 bg-white/10 text-white backdrop-blur hover:border-white/60",
              )}
            >
              <span className="flex overflow-hidden rounded-full ring-1 ring-black/10" aria-hidden>
                {t.swatch.map((c) => (
                  <span key={c} className="size-3.5" style={{ background: c }} />
                ))}
              </span>
              {m.design.templateNames[t.id]}
            </button>
          );
        })}
      </div>
      <p className="mt-3 max-w-xs text-center text-sm text-white/75">{m.landing.demoNote}</p>
    </div>
  );
}
