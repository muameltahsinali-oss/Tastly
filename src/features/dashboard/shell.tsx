"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Dialog as D } from "radix-ui";
import {
  BarChart3,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Palette,
  QrCode,
  Settings,
  Sparkles,
  UserRound,
  UtensilsCrossed,
  WandSparkles,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand";
import { LocaleSwitch } from "@/components/locale-switch";
import { Badge } from "@/components/ui/display";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/server/actions/auth";

type ShellProps = {
  restaurantName: string;
  slug: string;
  published: boolean;
  userName: string;
  userEmail: string | null;
  children: ReactNode;
};

export function DashboardShell(props: ShellProps) {
  const [open, setOpen] = useState(false);
  const { messages: m } = useI18n();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-e border-line bg-surface lg:flex">
        <SidebarContent {...props} />
      </aside>

      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-3 backdrop-blur lg:hidden">
        <D.Root open={open} onOpenChange={setOpen}>
          <D.Trigger
            className="inline-flex size-10 items-center justify-center rounded-md text-ink hover:bg-sunken"
            aria-label={m.nav.sectionMenu}
          >
            <MenuIcon className="size-5" />
          </D.Trigger>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-50 bg-ink/40 data-[state=open]:animate-fade-in" />
            <D.Content className="fixed inset-y-0 start-0 z-50 flex w-[290px] max-w-[85vw] flex-col bg-surface shadow-lg data-[state=open]:animate-fade-in">
              <D.Title className="sr-only">{m.nav.sectionMenu}</D.Title>
              <D.Description className="sr-only">{props.restaurantName}</D.Description>
              <D.Close
                className="absolute end-3 top-3 inline-flex size-9 items-center justify-center rounded-md hover:bg-sunken"
                aria-label={m.common.close}
              >
                <X className="size-4" />
              </D.Close>
              <SidebarContent {...props} onNavigate={() => setOpen(false)} />
            </D.Content>
          </D.Portal>
        </D.Root>
        <Logo />
        <span className="size-10" />
      </div>

      <main id="main" className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{props.children}</div>
      </main>
    </div>
  );
}

function SidebarContent({
  restaurantName,
  slug,
  published,
  userName,
  userEmail,
  onNavigate,
}: Omit<ShellProps, "children"> & { onNavigate?: () => void }) {
  const { locale, messages: m } = useI18n();
  const pathname = usePathname();
  const base = `/${locale}/dashboard`;
  const sections = [
    {
      label: null,
      items: [{ href: base, icon: LayoutDashboard, label: m.nav.overview, exact: true }],
    },
    {
      label: m.nav.sectionMenu,
      items: [
        { href: `${base}/menu`, icon: UtensilsCrossed, label: m.nav.menu },
        { href: `${base}/import`, icon: WandSparkles, label: m.nav.import },
        { href: `${base}/design`, icon: Palette, label: m.nav.design },
        { href: `${base}/share`, icon: QrCode, label: m.nav.share },
      ],
    },
    {
      label: m.nav.sectionGrowth,
      items: [
        { href: `${base}/analytics`, icon: BarChart3, label: m.nav.analytics },
        { href: `${base}/insights`, icon: Sparkles, label: m.nav.insights },
      ],
    },
    {
      label: m.nav.sectionSettings,
      items: [
        { href: `${base}/settings`, icon: Settings, label: m.nav.settings },
        { href: `${base}/account`, icon: UserRound, label: m.nav.account },
      ],
    },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5 pb-4">
        <Link href={base} onClick={onNavigate} aria-label="Tastly">
          <Logo />
        </Link>
        <div className="mt-5 rounded-lg border border-line bg-canvas px-3 py-2.5">
          <p className="truncate text-sm font-semibold">{restaurantName}</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <Badge tone={published ? "success" : "warning"}>{published ? m.overview.live : m.overview.draft}</Badge>
            <a
              href={`/${locale}/m/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
            >
              {m.nav.openMenu}
              <ExternalLink className="size-3" aria-hidden />
            </a>
          </div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Dashboard">
        {sections.map((s, i) => (
          <div key={i} className={cn(i > 0 && "mt-5")}>
            {s.label ? <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">{s.label}</p> : null}
            <ul className="space-y-0.5">
              {s.items.map((item) => {
                const active = "exact" in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors",
                        active ? "bg-brand-soft text-brand-ink" : "text-ink-soft hover:bg-sunken hover:text-ink",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{userName}</p>
            {userEmail ? <p className="truncate text-xs text-muted" dir="ltr">{userEmail}</p> : null}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <LocaleSwitch />
          <form action={signOutAction.bind(null, locale)}>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-ink-soft hover:bg-sunken hover:text-ink"
            >
              <LogOut className="size-4" aria-hidden />
              {m.common.signOut}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
