"use client";

import { ExternalLink } from "lucide-react";
import { QrCode } from "@/components/qr-code";
import { useI18n } from "@/i18n/client";
import { menuUrl } from "@/lib/site";
import { pick } from "@/lib/utils";
import type { DemoMenu } from "@/server/menu/demos";

export function DemoMenuList({ menus }: { menus: DemoMenu[] }) {
  const { locale, messages: m } = useI18n();
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-8 lg:grid-cols-4">
      {menus.map((d) => {
        const url = menuUrl(d.slug, locale, { qr: true });
                const name = pick(locale, d.name_ar, d.name_en);
        return (
          <li key={d.slug} className="flex flex-col">
            <div className="rounded-[24px] bg-[#fffaf2] p-3 shadow-[0_20px_40px_-25px_rgb(29_20_16/0.6)]">
              <QrCode value={url} label={`${m.share.qr}: ${name}`} className="w-full rounded-lg p-2" />
            </div>
            <p className="mt-4 text-2xl" style={{ fontFamily: "var(--font-lalezar)" }}>{name}</p>
            <p className="text-sm text-[#1d1410]/70">
              {m.businessTypes[d.business_type]}, {m.design.templateNames[d.template]}
            </p>
            <a
              href={menuUrl(d.slug, locale)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d1410] underline decoration-2 underline-offset-4"
            >
              {m.landing.demosOpen}
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
