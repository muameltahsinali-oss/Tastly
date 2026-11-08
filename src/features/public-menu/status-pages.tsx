import { Clock, SearchX } from "lucide-react";
import type { Messages } from "@/i18n/messages/en";

export function ComingSoon({ locale, name, strings }: { locale: "ar" | "en"; name: string; strings: Messages["publicMenu"] }) {
  return (
    <main dir={locale === "ar" ? "rtl" : "ltr"} className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-sunken text-ink-soft">
        <Clock className="size-6" aria-hidden />
      </div>
      <h1 className="mt-6 text-3xl font-semibold">{name}</h1>
      <p className="mt-2 text-lg text-ink-soft">{strings.comingSoonTitle}</p>
      <p className="mt-1 text-sm text-muted">{strings.comingSoonBody}</p>
    </main>
  );
}

export function MenuNotFound({ locale, strings }: { locale: "ar" | "en"; strings: Messages["publicMenu"] }) {
  return (
    <main dir={locale === "ar" ? "rtl" : "ltr"} className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-sunken text-ink-soft">
        <SearchX className="size-6" aria-hidden />
      </div>
      <h1 className="mt-6 text-2xl font-semibold">{strings.notFoundTitle}</h1>
      <p className="mt-2 text-sm text-muted">{strings.notFoundBody}</p>
    </main>
  );
}
