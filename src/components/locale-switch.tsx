"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Languages } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** Switches /ar/... <-> /en/... keeping the rest of the URL. */
export function LocaleSwitch({ className }: { className?: string }) {
  const { locale, messages } = useI18n();
  const pathname = usePathname();
  const search = useSearchParams();
  const target = locale === "ar" ? "en" : "ar";
  const href = `/${target}${pathname.slice(3)}${search.size ? `?${search.toString()}` : ""}`;
  return (
    <Link
      href={href}
      hrefLang={target}
      lang={target}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-ink-soft hover:bg-sunken hover:text-ink",
        className,
      )}
    >
      <Languages className="size-4" aria-hidden />
      {messages.common.switchLanguage}
    </Link>
  );
}
