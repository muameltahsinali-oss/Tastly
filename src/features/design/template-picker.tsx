"use client";

import { Check } from "lucide-react";
import type { MenuTemplate } from "@/lib/supabase/database.types";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { MenuRenderer } from "@/features/templates/registry";
import { TEMPLATES } from "@/features/templates/catalog";
import type { PublicMenu } from "@/features/public-menu/types";

/** Scaled, non-interactive live render of a template. */
export function TemplateThumb({ menu, template, width = 180, height = 300 }: { menu: PublicMenu; template: MenuTemplate; width?: number; height?: number }) {
  const { locale, messages: m } = useI18n();
  const scale = width / 390;
  return (
    <div className="relative overflow-hidden rounded-lg bg-white" style={{ width, height }} aria-hidden inert>
      <div className="pointer-events-none absolute start-0 top-0 origin-top-left rtl:origin-top-right" style={{ width: 390, height: height / scale, transform: `scale(${scale})` }}>
        <div className="h-full overflow-hidden [&_.fixed]:hidden">
          <MenuRenderer menu={menu} template={template} locale={locale} strings={m.publicMenu} preview />
        </div>
      </div>
    </div>
  );
}

export function TemplatePicker({
  value,
  onChange,
  menu,
}: {
  value: MenuTemplate;
  onChange: (t: MenuTemplate) => void;
  menu: PublicMenu;
}) {
  const { messages: m } = useI18n();
  return (
    <div role="radiogroup" aria-label={m.design.templates} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {TEMPLATES.map((t) => {
        const selected = value === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(t.id)}
            className={cn(
              "group rounded-xl border bg-surface p-2 text-start transition-shadow",
              selected ? "border-brand ring-2 ring-brand/30" : "border-line hover:shadow-md",
            )}
          >
            <div className="relative overflow-hidden rounded-lg border border-line">
              <div className="flex justify-center bg-canvas">
                <TemplateThumb menu={menu} template={t.id} width={180} height={260} />
              </div>
              {selected ? (
                <span className="absolute end-2 top-2 inline-flex size-6 items-center justify-center rounded-full bg-brand text-white shadow">
                  <Check className="size-4" aria-hidden />
                </span>
              ) : null}
            </div>
            <div className="px-1 pt-2.5 pb-1">
              <p className="text-sm font-semibold">{m.design.templateNames[t.id]}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{m.design.templateDescriptions[t.id]}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
