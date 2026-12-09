"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Copy, ExternalLink, KeyRound, MonitorSmartphone, MoreHorizontal, Plus, QrCode, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/display";
import { Field, Input } from "@/components/ui/form";
import { ConfirmDialog, Dialog, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, Switch } from "@/components/ui/primitives";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { fmt, formatDate } from "@/i18n/format";
import type { StaffRow } from "@/lib/supabase/database.types";
import { createStaffAction, deleteStaffAction, setCashierOrderingAction, updateStaffAction } from "@/server/actions/staff";

type Staff = Omit<StaffRow, "pin_hash">;

export function StaffView({ staff, cashierOrdering, cashierUrl }: { staff: Staff[]; cashierOrdering: boolean; cashierUrl: string }) {
  const { locale, messages: m } = useI18n();
  const s = m.staff;
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [pinFor, setPinFor] = useState<Staff | null>(null);
  const [deleting, setDeleting] = useState<Staff | null>(null);
  const [ordering, setOrdering] = useState(cashierOrdering);
  const [now] = useState(() => Date.now());
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(errorText(m, r.error));
      router.refresh();
    });

  return (
    <div>
      <PageHeader
        eyebrow={m.nav.sectionSettings}
        title={s.title}
        description={s.subtitle}
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            {s.add}
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="bg-ember border-char text-[#fbf3e6]">
          <div className="p-5">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-saffron">
                <MonitorSmartphone className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-xl font-semibold">{m.pos.cashierLink}</h2>
                <p className="mt-1 text-sm text-[#d9c7ab]">{m.pos.cashierLinkHint}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/[0.07] p-1.5 ps-3 ring-1 ring-white/10 ring-inset">
              <code className="min-w-0 flex-1 truncate text-sm text-[#fbf3e6]" dir="ltr">
                {cashierUrl}
              </code>
              <Button
                size="sm"
                variant="saffron"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(cashierUrl);
                    toast.success(m.common.copied);
                  } catch {
                    /* clipboard blocked */
                  }
                }}
              >
                <Copy className="size-3.5" aria-hidden />
                {m.common.copy}
              </Button>
              <Button asChild size="sm" variant="ghost" className="text-[#fbf3e6] hover:bg-white/10 hover:text-white">
                <a href={cashierUrl} target="_blank" rel="noopener" aria-label={m.pos.openInNewTab}>
                  <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-start gap-3 p-5">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-saffron-soft text-[#8a5a12]">
              <QrCode className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <label htmlFor="cashier-ordering" className="font-display text-xl font-semibold">
                {s.ordering}
              </label>
              <p id="cashier-ordering-hint" className="mt-1 text-sm text-muted">
                {s.orderingHint}
              </p>
            </div>
            <Switch
              id="cashier-ordering"
              checked={ordering}
              disabled={pending}
              aria-describedby="cashier-ordering-hint"
              onCheckedChange={(v) => {
                setOrdering(v);
                run(async () => {
                  const r = await setCashierOrderingAction(v);
                  if (!r.ok) setOrdering(!v);
                  return r;
                });
              }}
            />
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title={s.title} />
        {staff.length === 0 ? (
          <EmptyState
            icon={<UsersRound className="size-6" />}
            title={s.empty}
            body={s.subtitle}
            action={
              <Button onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden />
                {s.add}
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-line/80">
            {staff.map((x) => {
              const locked = x.locked_until && Date.parse(x.locked_until) > now;
              return (
                <li key={x.id} className="flex items-center gap-4 px-5 py-3.5">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-char font-semibold text-saffron">
                    {x.name.trim()[0]?.toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-medium">
                      {x.name}
                      {!x.is_active ? <Badge>{m.common.disabled}</Badge> : null}
                      {locked ? <Badge tone="danger">{s.locked}</Badge> : null}
                    </p>
                    <p className="text-xs text-muted">
                      {s.lastLogin}: {x.last_login_at ? formatDate(x.last_login_at, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : s.never}
                    </p>
                  </div>
                  <Switch
                    checked={x.is_active}
                    label={`${s.active}: ${x.name}`}
                    disabled={pending}
                    onCheckedChange={(v) => run(() => updateStaffAction({ id: x.id, is_active: v }))}
                  />
                  <Menu>
                    <MenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={m.common.more}>
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </MenuTrigger>
                    <MenuContent>
                      <MenuItem onSelect={() => setPinFor(x)}>
                        <KeyRound className="size-4" aria-hidden />
                        {s.resetPin}
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem destructive onSelect={() => setDeleting(x)}>
                        <Trash2 className="size-4" aria-hidden />
                        {m.common.delete}
                      </MenuItem>
                    </MenuContent>
                  </Menu>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <StaffDialog
        key={adding ? "add" : pinFor ? `pin-${pinFor.id}` : "closed"}
        mode={adding ? "add" : pinFor ? "pin" : null}
        staff={pinFor}
        onOpenChange={(v) => {
          if (!v) {
            setAdding(false);
            setPinFor(null);
          }
        }}
        onSaved={() => {
          setAdding(false);
          setPinFor(null);
          router.refresh();
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        title={deleting ? fmt(s.deleteTitle, { name: deleting.name }) : ""}
        confirmLabel={m.common.delete}
        cancelLabel={m.common.cancel}
        loading={pending}
        onConfirm={() => {
          if (!deleting) return;
          const id = deleting.id;
          setDeleting(null);
          run(() => deleteStaffAction(id));
        }}
      />
    </div>
  );
}

function StaffDialog({
  mode,
  staff,
  onOpenChange,
  onSaved,
}: {
  mode: "add" | "pin" | null;
  staff: Staff | null;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const { messages: m } = useI18n();
  const s = m.staff;
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!mode) return null;
  const save = () =>
    start(async () => {
      setError(null);
      const r = mode === "add" ? await createStaffAction({ name, pin }) : await updateStaffAction({ id: staff!.id, pin });
      if (!r.ok) return setError(errorText(m, r.error));
      onSaved();
    });
  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
      size="sm"
      title={mode === "add" ? s.add : `${s.resetPin} · ${staff?.name ?? ""}`}
      closeLabel={m.common.close}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {m.common.cancel}
          </Button>
          <Button loading={pending} onClick={save}>
            {m.common.save}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        {mode === "add" ? <Field label={s.name}>{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} autoFocus />}</Field> : null}
        <Field label={mode === "add" ? s.pin : s.newPin}>
          {(id) => (
            <Input
              id={id}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, "").slice(0, 8))}
              inputMode="numeric"
              autoComplete="new-password"
              type="password"
              dir="ltr"
              className="text-center text-lg tracking-[0.4em]"
              autoFocus={mode === "pin"}
            />
          )}
        </Field>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
