"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Alert } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt } from "@/i18n/format";
import {
  googleSignInAction,
  requestPasswordResetAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
} from "@/server/actions/auth";

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
    </div>
  );
}

function GoogleButton({ next }: { next?: string }) {
  const { locale, messages: m } = useI18n();
  const [pending, start] = useTransition();
  if (process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED !== "true") return null;
  return (
    <>
      <Button
        variant="secondary"
        className="w-full"
        loading={pending}
        onClick={() =>
          start(async () => {
            const r = await googleSignInAction({ locale, next });
            if (r.ok) window.location.href = r.data.url;
          })
        }
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
        </svg>
        {m.auth.google}
      </Button>
      <div className="my-6 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />
        {m.common.or}
        <span className="h-px flex-1 bg-line" />
      </div>
    </>
  );
}

export function LoginForm() {
  const { locale, messages: m } = useI18n();
  const search = useSearchParams();
  const next = search.get("next") ?? undefined;
  const [error, setError] = useState<string | null>(search.get("error") === "link_invalid" ? "linkInvalid" : null);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const r = await signInAction({
        email: String(fd.get("email") ?? ""),
        password: String(fd.get("password") ?? ""),
        locale,
        next,
      });
      if (r && !r.ok) setError(r.error);
    });
  }

  return (
    <>
      <Heading title={m.auth.loginTitle} subtitle={m.auth.loginSubtitle} />
      <GoogleButton next={next} />
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error ? <Alert tone="danger">{errorText(m, error)}</Alert> : null}
        <Field label={m.auth.email}>
          {(id) => <Input id={id} name="email" type="email" autoComplete="email" required inputMode="email" dir="ltr" />}
        </Field>
        <Field label={m.auth.password}>
          {(id) => <Input id={id} name="password" type="password" autoComplete="current-password" required dir="ltr" />}
        </Field>
        <div className="-mt-1 text-end">
          <Link href={`/${locale}/forgot-password`} className="text-sm text-brand hover:underline">
            {m.auth.forgot}
          </Link>
        </div>
        <Button type="submit" size="lg" loading={pending} className="w-full">
          {m.auth.login}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {m.auth.noAccount}{" "}
        <Link href={`/${locale}/signup`} className="font-medium text-brand hover:underline">
          {m.landing.nav.signup}
        </Link>
      </p>
    </>
  );
}

export function SignupForm() {
  const { locale, messages: m } = useI18n();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    setFieldErrors({});
    start(async () => {
      const r = await signUpAction({
        name: String(fd.get("name") ?? ""),
        email: String(fd.get("email") ?? ""),
        password: String(fd.get("password") ?? ""),
        locale,
      });
      if (!r.ok) {
        setError(r.error);
        setFieldErrors(r.fieldErrors ?? {});
        return;
      }
      if (r.data.needsConfirmation) setSentTo(r.data.email);
      else router.push(`/${locale}/onboarding`);
    });
  }

  if (sentTo) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-brand-soft text-brand">
          <MailCheck className="size-7" aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold">{m.auth.checkEmailTitle}</h1>
        <p className="mt-2 text-sm text-ink-soft">{fmt(m.auth.checkEmailBody, { email: sentTo })}</p>
      </div>
    );
  }

  return (
    <>
      <Heading title={m.auth.signupTitle} subtitle={m.auth.signupSubtitle} />
      <GoogleButton />
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error && error !== "validation" ? <Alert tone="danger">{errorText(m, error)}</Alert> : null}
        <Field label={m.auth.fullName} error={fieldErrors.name ? errorText(m, fieldErrors.name) : null}>
          {(id, d, invalid) => (
            <Input id={id} name="name" autoComplete="name" required aria-describedby={d} aria-invalid={invalid} />
          )}
        </Field>
        <Field label={m.auth.email} error={fieldErrors.email ? m.errors.validation : null}>
          {(id, d, invalid) => (
            <Input id={id} name="email" type="email" autoComplete="email" required dir="ltr" aria-describedby={d} aria-invalid={invalid} />
          )}
        </Field>
        <Field
          label={m.auth.password}
          hint={m.auth.passwordHint}
          error={fieldErrors.password ? errorText(m, fieldErrors.password) : null}
        >
          {(id, d, invalid) => (
            <Input
              id={id}
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              dir="ltr"
              aria-describedby={d}
              aria-invalid={invalid}
            />
          )}
        </Field>
        <Button type="submit" size="lg" loading={pending} className="w-full">
          {m.auth.signup}
        </Button>
        <p className="text-center text-xs text-muted">{m.auth.terms}</p>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {m.auth.haveAccount}{" "}
        <Link href={`/${locale}/login`} className="font-medium text-brand hover:underline">
          {m.auth.login}
        </Link>
      </p>
    </>
  );
}

export function ForgotPasswordForm() {
  const { locale, messages: m } = useI18n();
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Heading title={m.auth.forgotTitle} subtitle={m.auth.forgotSubtitle} />
      {sent ? (
        <Alert tone="success">{fmt(m.auth.resetSent, { email: sent })}</Alert>
      ) : (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const email = String(new FormData(e.currentTarget).get("email") ?? "");
            setError(null);
            start(async () => {
              const r = await requestPasswordResetAction({ email, locale });
              if (r.ok) setSent(r.data.email);
              else setError(r.error);
            });
          }}
        >
          {error ? <Alert tone="danger">{errorText(m, error)}</Alert> : null}
          <Field label={m.auth.email}>
            {(id) => <Input id={id} name="email" type="email" autoComplete="email" required dir="ltr" />}
          </Field>
          <Button type="submit" size="lg" loading={pending} className="w-full">
            {m.auth.sendReset}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href={`/${locale}/login`} className="text-brand hover:underline">
          {m.common.back}
        </Link>
      </p>
    </>
  );
}

export function ResetPasswordForm() {
  const { locale, messages: m } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Heading title={m.auth.resetTitle} subtitle={m.auth.passwordHint} />
      {done ? (
        <div className="flex flex-col gap-4">
          <Alert tone="success">{m.auth.passwordUpdated}</Alert>
          <Button asChild size="lg">
            <Link href={`/${locale}/dashboard`}>{m.onboarding.publish.goDashboard}</Link>
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const password = String(new FormData(e.currentTarget).get("password") ?? "");
            setError(null);
            start(async () => {
              const r = await updatePasswordAction({ password });
              if (r.ok) setDone(true);
              else setError(r.fieldErrors?.password ?? r.error);
            });
          }}
        >
          {error ? <Alert tone="danger">{errorText(m, error)}</Alert> : null}
          <Field label={m.auth.newPassword}>
            {(id) => (
              <Input id={id} name="password" type="password" autoComplete="new-password" minLength={8} required dir="ltr" />
            )}
          </Field>
          <Button type="submit" size="lg" loading={pending} className="w-full">
            {m.auth.updatePassword}
          </Button>
        </form>
      )}
    </>
  );
}
