"use client";

import { useMemo } from "react";
import type { MenuTemplate } from "@/lib/supabase/database.types";
import { TemplateThumb } from "@/features/design/template-picker";
import { sampleMenu } from "@/features/templates/sample-menu";

/** Small live render of a template inside a phone bezel (display only). */
export function KitchenThumb({ template }: { template: MenuTemplate }) {
  const menu = useMemo(() => sampleMenu({ template }), [template]);
  return (
    <div className="rounded-[22px] bg-[#1d1410] p-1.5 shadow-[0_20px_40px_-15px_rgb(0_0_0/0.6)]">
      <div className="overflow-hidden rounded-[17px]">
        <TemplateThumb menu={menu} template={template} width={128} height={240} />
      </div>
    </div>
  );
}
