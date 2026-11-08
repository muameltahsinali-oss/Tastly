"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Monitor, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/display";
import { Switch } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { cn } from "@/lib/utils";
import { contrastRatio } from "@/lib/color";
import type { MenuTemplate } from "@/lib/supabase/database.types";
import type { ThemeSettings } from "@/lib/validation";
import type { PublicMenu } from "@/features/public-menu/types";
import { MenuRenderer } from "@/features/templates/registry";
import { saveDesignAction } from "@/server/actions/restaurant";
import { TemplatePicker } from "./template-picker";

const ACCENTS = ["#b4441f", "#e8501a", "#c8a35f", "#9c3d22", "#2f5d50", "#1f5fae", "#7c3aed", "#161512"];

export function DesignStudio({ menu, isSample }: { menu: PublicMenu; isSample: boolean }) {
  const { locale, messages: m } = useI18n();
  const d = m.design;
  const router = useRouter();
  const [template, setTemplate] = useState<MenuTemplate>(menu.restaurant.template);
  const [theme, setTheme] = useState<ThemeSettings>(menu.restaurant.theme);
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile");
  const [pending, start] = useTransition();
  const dirty = template !== menu.restaurant.template || JSON.stringify(theme) !== JSON.stringify(menu.restaurant.theme);

  const preview = useMemo<PublicMenu>(() => ({ ...menu, restaurant: { ...menu.restaurant, template, theme } }), [menu, template, theme]);
  const set = <K extends keyof ThemeSettings>(k: K, v: ThemeSettings[K]) => setTheme((t) => ({ ...t, [k]: v }));
  const lowContrast = theme.accent ? contrastRatio(theme.accent, "#ffffff") < 3 && contrastRatio(theme.accent, "#111111") < 3 : false;

  return (
    <div>
      <PageHeader
        title={d.title}
        description={d.subtitle}
        actions={
          <Button
            disabled={!dirty}
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await saveDesignAction({ template, theme });
                if (!r.ok) return void toast.error(errorText(m, r.error));
                toast.success(d.saved);
                router.refresh();
              })
            }
          >
            {m.common.save}
          </Button>
        }
      />
      <section aria-labelledby="tpl-h">
        <h2 id="tpl-h" className="mb-3 text-sm font-semibold">
          {d.templates}
        </h2>
        <TemplatePicker value={template} onChange={setTemplate} menu={preview} />
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <CardHeader title={d.customize} />
          <div className="flex flex-col gap-5 p-5">
            <fieldset>
              <legend className="text-sm font-medium">{d.accent}</legend>
              <p className="text-xs text-muted">{d.accentHint}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => set("accent", undefined)}
                  aria-pressed={!theme.accent}
                  className={cn("h-8 rounded-full border px-3 text-xs", !theme.accent ? "border-ink" : "border-line")}
                >
                  {d.defaultAccent}
                </button>
                {ACCENTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set("accent", c)}
                    aria-label={c}
                    aria-pressed={theme.accent === c}
                    className={cn("size-8 rounded-full ring-offset-2 transition-shadow", theme.accent === c && "ring-2 ring-ink")}
                    style={{ background: c }}
                  />
                ))}
                <label className="relative size-8 overflow-hidden rounded-full border border-line" title={d.accent}>
                  <span className="sr-only">{d.accent}</span>
                  <input
                    type="color"
                    value={theme.accent ?? "#b4441f"}
                    onChange={(e) => set("accent", e.target.value)}
                    className="absolute -inset-2 size-12 cursor-pointer"
                  />
                </label>
              </div>
            </fieldset>
            {lowContrast ? <p className="text-xs text-warning">{d.lowContrast}</p> : null}
            <Toggle label={d.showImages} checked={theme.showImages ?? true} onChange={(v) => set("showImages", v)} />
            <Toggle label={d.compact} checked={theme.compact ?? false} onChange={(v) => set("compact", v)} />
            <Toggle label={d.showFeatured} checked={theme.showFeatured ?? true} onChange={(v) => set("showFeatured", v)} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title={d.preview}
            description={isSample ? d.sampleNotice : undefined}
            action={
              <div className="inline-flex rounded-md border border-line bg-canvas p-0.5">
                {(["mobile", "desktop"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={device === k}
                    onClick={() => setDevice(k)}
                    className={cn("inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium", device === k ? "bg-surface shadow-xs" : "text-muted")}
                  >
                    {k === "mobile" ? <Smartphone className="size-3.5" aria-hidden /> : <Monitor className="size-3.5" aria-hidden />}
                    {k === "mobile" ? d.previewMobile : d.previewDesktop}
                  </button>
                ))}
              </div>
            }
          />
          <div className="flex justify-center bg-canvas p-4">
            <div
              className={cn(
                "relative overflow-y-auto border border-line bg-white shadow-md [transform:translateZ(0)]",
                device === "mobile" ? "h-[680px] w-[375px] max-w-full rounded-[28px]" : "h-[680px] w-full rounded-lg",
              )}
            >
              <MenuRenderer menu={preview} locale={locale} strings={m.publicMenu} preview />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm font-medium">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} label={label} />
    </label>
  );
}
