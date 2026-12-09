"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Delete, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocaleSwitch } from "@/components/locale-switch";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { cn } from "@/lib/utils";
import { posLoginAction } from "@/server/actions/pos";

/** Cashier PIN sign-in: pick your name, type your PIN (keypad or keyboard). */
export function PosLogin({
  slug,
  restaurantName,
  staff,
}: {
  slug: string;
  restaurantName: string;
  staff: { id: string; name: string }[];
}) {
  const { locale, messages: m } = useI18n();
  const p = m.pos;
  const router = useRouter();
  const [staffId, setStaffId] = useState<string | null>(staff.length === 1 ? staff[0].id : null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const press = (d: string) => {
    setError(null);
    setPin((v) => (v.length >= 8 ? v : v + d));
  };
  const submit = () => {
    if (!staffId || pin.length < 4) return;
    start(async () => {
      const r = await posLoginAction({ slug, staffId, pin });
      if (!r.ok) {
        setError(errorText(m, r.error));
        setPin("");
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="bg-ember flex min-h-dvh flex-col text-[#fbf3e6]">
      <header className="flex items-center justify-between px-5 py-4">
        <p className="eyebrow text-saffron">Tastly · {p.title}</p>
        <LocaleSwitch className="rounded-xl text-[#d9c7ab] hover:bg-white/[0.06] hover:text-[#fffaf1]" />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-10">
        <div className="w-full max-w-md">
          <div className="text-center">
            <h1 className="font-display text-4xl font-semibold">{restaurantName}</h1>
            <p className="mt-2 text-[#d9c7ab]">{staff.length ? p.signInBody : p.noStaff}</p>
          </div>

          {staff.length ? (
            <div className="mt-8 rounded-[24px] bg-surface p-5 text-ink shadow-lg sm:p-6">
              <div role="radiogroup" aria-label={p.choose} className="flex flex-wrap gap-2">
                {staff.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={staffId === s.id}
                    onClick={() => {
                      setStaffId(s.id);
                      setError(null);
                    }}
                    className={cn(
                      "inline-flex h-11 items-center gap-2 rounded-full border ps-1.5 pe-4 text-sm font-semibold transition-colors",
                      staffId === s.id ? "border-char bg-char text-[#fbf3e6]" : "border-line-strong bg-surface hover:border-ink/30",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex size-8 items-center justify-center rounded-full text-sm",
                        staffId === s.id ? "bg-saffron text-char" : "bg-sunken text-ink-soft",
                      )}
                      aria-hidden
                    >
                      {s.name.trim()[0]?.toUpperCase()}
                    </span>
                    {s.name}
                  </button>
                ))}
              </div>

              <form
                className="mt-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <label htmlFor="pos-pin" className="text-sm font-medium text-ink-soft">
                  {p.pin}
                </label>
                <div className="relative mt-2">
                  <LockKeyhole className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
                  <input
                    id="pos-pin"
                    value={pin}
                    onChange={(e) => {
                      setError(null);
                      setPin(e.target.value.replace(/[^0-9٠-٩]/g, "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).slice(0, 8));
                    }}
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    dir="ltr"
                    aria-invalid={error ? true : undefined}
                    className="h-14 w-full rounded-2xl border border-line-strong bg-canvas ps-12 pe-4 text-center text-2xl tracking-[0.5em] outline-none focus:border-brand focus:ring-3 focus:ring-brand/15"
                  />
                </div>
                {error ? (
                  <p role="alert" className="mt-2 text-sm font-medium text-danger">
                    {error}
                  </p>
                ) : null}

                <div className="mt-4 grid grid-cols-3 gap-2" dir="ltr">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                    <KeyButton key={d} onClick={() => press(d)}>
                      {d}
                    </KeyButton>
                  ))}
                  <KeyButton onClick={() => setPin("")} aria-label={m.common.cancel} className="text-base text-muted">
                    C
                  </KeyButton>
                  <KeyButton onClick={() => press("0")}>0</KeyButton>
                  <KeyButton onClick={() => setPin((v) => v.slice(0, -1))} aria-label="Backspace">
                    <Delete className="size-5" aria-hidden />
                  </KeyButton>
                </div>

                <Button type="submit" size="xl" className="mt-4 w-full" loading={pending} disabled={!staffId || pin.length < 4}>
                  {p.signIn}
                </Button>
              </form>
            </div>
          ) : null}

          <p className="mt-6 text-center text-sm text-[#d9c7ab]">
            <Link href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/pos/${slug}`)}`} className="font-semibold text-saffron hover:underline">
              {p.ownerSignIn}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function KeyButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-14 items-center justify-center rounded-2xl bg-sunken text-xl font-semibold text-ink transition-colors hover:bg-line active:scale-[0.98]",
        className,
      )}
      {...props}
    />
  );
}
