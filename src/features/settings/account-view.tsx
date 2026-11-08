"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/display";
import { Field, Input } from "@/components/ui/form";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt, formatNumber } from "@/i18n/format";
import type { PlanTier } from "@/lib/supabase/database.types";
import { updatePasswordAction, updateProfileNameAction } from "@/server/actions/auth";

export function AccountView({
  name,
  email,
  plan,
  limits,
  usage,
  products,
}: {
  name: string;
  email: string | null;
  plan: PlanTier;
  limits: { products: number; aiRequestsPerDay: number };
  usage: number;
  products: number;
}) {
  const { locale, messages: m } = useI18n();
  const a = m.account;
  const [displayName, setDisplayName] = useState(name);
  const [password, setPassword] = useState("");
  const [pending, start] = useTransition();
  const n = (v: number) => formatNumber(v, locale);
  const pct = (used: number, max: number) => Math.min(100, Math.round((used / Math.max(1, max)) * 100));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={a.title} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={a.profile} />
          <div className="flex flex-col gap-4 p-5">
            <Field label={m.auth.fullName}>{(id) => <Input id={id} value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} />}</Field>
            <Field label={a.email}>{(id) => <Input id={id} value={email ?? ""} readOnly disabled dir="ltr" />}</Field>
            <div className="flex justify-end">
              <Button
                variant="secondary"
                loading={pending}
                onClick={() =>
                  start(async () => {
                    const r = await updateProfileNameAction({ name: displayName });
                    if (r.ok) toast.success(m.common.saved);
                    else toast.error(errorText(m, r.error));
                  })
                }
              >
                {m.common.save}
              </Button>
            </div>
            <form
              className="flex flex-col gap-3 border-t border-line pt-4"
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const r = await updatePasswordAction({ password });
                  if (r.ok) {
                    toast.success(m.auth.passwordUpdated);
                    setPassword("");
                  } else toast.error(errorText(m, r.fieldErrors?.password ?? r.error));
                });
              }}
            >
              <Field label={a.changePassword} hint={m.auth.passwordHint}>
                {(id, d) => <Input id={id} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} dir="ltr" aria-describedby={d} />}
              </Field>
              <div className="flex justify-end">
                <Button type="submit" variant="secondary" disabled={password.length < 8} loading={pending}>
                  {m.auth.updatePassword}
                </Button>
              </div>
            </form>
          </div>
        </Card>
        <Card>
          <CardHeader title={a.plan} action={<Badge tone="brand">{a.planNames[plan]}</Badge>} />
          <div className="flex flex-col gap-5 p-5">
            <Meter label={a.usage} value={fmt(a.usageOf, { used: n(usage), limit: n(limits.aiRequestsPerDay) })} percent={pct(usage, limits.aiRequestsPerDay)} />
            <Meter label={m.overview.products} value={`${n(products)} / ${n(limits.products)}`} percent={pct(products, limits.products)} />
            <div>
              <p className="text-sm font-medium">{a.limits}</p>
              <ul className="mt-2 list-disc ps-5 text-sm text-ink-soft">
                <li>{fmt(a.productsLimit, { count: n(limits.products) })}</li>
                <li>{fmt(a.aiLimit, { count: n(limits.aiRequestsPerDay) })}</li>
              </ul>
            </div>
            <p className="rounded-md bg-canvas px-3 py-2 text-sm text-ink-soft">{a.upgradeNote}</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Meter({ label, value, percent }: { label: string; value: string; percent: number }) {
  const tone = percent >= 90 ? "bg-danger" : percent >= 70 ? "bg-warning" : "bg-brand";
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-ink-soft tabular">{value}</span>
      </div>
      <div className="mt-1.5 h-2 rounded-full bg-brand-soft" role="meter" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-2 rounded-full ${tone}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
