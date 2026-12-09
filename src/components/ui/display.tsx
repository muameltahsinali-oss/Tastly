import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={cn(
        "rounded-[18px] border border-line bg-surface shadow-[0_1px_0_rgb(255_255_255/0.7)_inset,0_1px_2px_rgb(29_20_16/0.04),0_8px_24px_-16px_rgb(29_20_16/0.18)]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3 border-b border-line/80 px-5 py-4", className)}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

const badgeTones = {
  neutral: "bg-sunken text-ink-soft ring-line-strong/60",
  brand: "bg-brand-soft text-brand-ink ring-brand/15",
  success: "bg-success-soft text-success ring-success/15",
  warning: "bg-warning-soft text-warning ring-warning/20",
  danger: "bg-danger-soft text-danger ring-danger/15",
  info: "bg-info-soft text-info ring-info/15",
  saffron: "bg-saffron-soft text-[#8a5a12] ring-saffron/30",
  dark: "bg-char text-[#fbf3e6] ring-char",
} as const;

export type BadgeTone = keyof typeof badgeTones;

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-line/70", className)} aria-hidden />;
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      {icon ? (
        <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-saffron-soft text-[#8a5a12] ring-1 ring-saffron/25 ring-inset">
          {icon}
        </div>
      ) : null}
      <h3 className="font-display text-xl text-ink">{title}</h3>
      {body ? <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{body}</p> : null}
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2 text-brand">{eyebrow}</p> : null}
        <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[34px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

const metricTones = {
  plain: "",
  positive: "text-success",
  negative: "text-danger",
} as const;

/** KPI tile: label, big tabular value, optional icon and footnote. Server-safe (no hooks). */
export function Metric({
  label,
  value,
  sub,
  icon,
  tone = "plain",
  emphasis,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: keyof typeof metricTones;
  emphasis?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[18px] border p-4 sm:p-5",
        emphasis
          ? "bg-ember border-char text-[#fbf3e6] shadow-md"
          : "border-line bg-surface shadow-[0_1px_2px_rgb(29_20_16/0.04),0_8px_24px_-16px_rgb(29_20_16/0.18)]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-[13px] font-medium", emphasis ? "text-[#e9d9c0]" : "text-muted")}>{label}</p>
        {icon ? (
          <span
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-xl",
              emphasis ? "bg-white/10 text-saffron" : "bg-sunken text-ink-soft",
            )}
            aria-hidden
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className={cn("mt-2 text-[26px] leading-none font-semibold tracking-tight tabular sm:text-[28px]", !emphasis && metricTones[tone])}>
        {value}
      </p>
      {sub ? <div className={cn("mt-2 text-xs", emphasis ? "text-[#e9d9c0]" : "text-muted")}>{sub}</div> : null}
    </div>
  );
}

export function Alert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const tones = {
    info: "border-info/20 bg-info-soft text-info",
    warning: "border-warning/25 bg-warning-soft text-warning",
    danger: "border-danger/20 bg-danger-soft text-danger",
    success: "border-success/20 bg-success-soft text-success",
  };
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone], className)}>
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? <div className={cn(title && "mt-0.5", "text-ink-soft")}>{children}</div> : null}
    </div>
  );
}

/** Simple responsive data table wrapper with consistent header styling. */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative overflow-x-auto", className)}>
      <table className="w-full text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-start [&_th]:text-xs [&_th]:font-semibold [&_th]:whitespace-nowrap [&_th]:text-muted [&_thead]:bg-sunken/60 [&_tbody_tr]:border-t [&_tbody_tr]:border-line/80 [&_tbody_tr:hover]:bg-[#fffaf1]">
        {children}
      </table>
    </div>
  );
}
