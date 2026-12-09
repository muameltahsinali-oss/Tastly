"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Dialog as D } from "radix-ui";
import {
  BarChart3,
  Boxes,
  CalculatorIcon,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  MonitorSmartphone,
  Palette,
  QrCode,
  ReceiptText,
  Settings,
  Sparkles,
  TrendingUp,
  UserRound,
  UsersRound,
  UtensilsCrossed,
  Wallet,
  WandSparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import { LocaleSwitch } from "@/components/locale-switch";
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

type NavItem = { href: string; icon: LucideIcon; label: string; exact?: boolean; external?: boolean };

export function DashboardShell(props: ShellProps) {
  const [open, setOpen] = useState(false);
  const { messages: m } = useI18n();
  return (
    <div className="bg-paper min-h-dvh lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      <aside className="bg-ember sticky top-0 hidden h-dvh flex-col text-[#e9d9c0] lg:flex">
        <SidebarContent {...props} />
      </aside>

      <div className="bg-ember sticky top-0 z-40 flex h-14 items-center justify-between px-3 text-[#fbf3e6] lg:hidden">
        <D.Root open={open} onOpenChange={setOpen}>
          <D.Trigger
            className="inline-flex size-10 items-center justify-center rounded-xl hover:bg-white/10"
            aria-label={m.nav.sectionMenu}
          >
            <MenuIcon className="size-5" />
          </D.Trigger>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-50 bg-char/50 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
            <D.Content className="bg-ember fixed inset-y-0 start-0 z-50 flex w-[290px] max-w-[85vw] flex-col text-[#e9d9c0] shadow-lg data-[state=open]:animate-fade-in">
              <D.Title className="sr-only">{m.nav.sectionMenu}</D.Title>
              <D.Description className="sr-only">{props.restaurantName}</D.Description>
              <D.Close
                className="absolute end-3 top-4 inline-flex size-9 items-center justify-center rounded-xl text-[#e9d9c0] hover:bg-white/10"
                aria-label={m.common.close}
              >
                <X className="size-4" />
              </D.Close>
              <SidebarContent {...props} onNavigate={() => setOpen(false)} />
            </D.Content>
          </D.Portal>
        </D.Root>
        <Wordmark />
        <span className="size-10" />
      </div>

      <main id="main" className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-6xl">{props.children}</div>
      </main>
    </div>
  );
}

/** Light-on-dark wordmark for the sidebar. */
function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="10" fill="var(--color-saffron)" />
        <path
          d="M9 9.5h14M12 9.5v4.2a4 4 0 0 0 8 0V9.5M16 13.5V23"
          fill="none"
          stroke="var(--color-char)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-[22px] leading-none font-semibold tracking-tight text-[#fbf3e6]">Tastly</span>
    </span>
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
  const sections: { label: string | null; items: NavItem[] }[] = [
    { label: null, items: [{ href: base, icon: LayoutDashboard, label: m.nav.overview, exact: true }] },
    {
      label: m.nav.sectionSales,
      items: [
        { href: `/${locale}/pos/${slug}`, icon: MonitorSmartphone, label: m.nav.cashier, external: true },
        { href: `${base}/orders`, icon: ReceiptText, label: m.nav.orders },
      ],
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
      label: m.nav.sectionFinance,
      items: [
        { href: `${base}/finance`, icon: TrendingUp, label: m.nav.profits },
        { href: `${base}/expenses`, icon: Wallet, label: m.nav.expenses },
        { href: `${base}/inventory`, icon: Boxes, label: m.nav.inventory },
        { href: `${base}/costing`, icon: CalculatorIcon, label: m.nav.costing },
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
        { href: `${base}/staff`, icon: UsersRound, label: m.nav.staff },
        { href: `${base}/account`, icon: UserRound, label: m.nav.account },
      ],
    },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-4">
        <Link href={base} onClick={onNavigate} aria-label="Tastly" className="inline-flex rounded-lg">
          <Wordmark />
        </Link>
        <div className="mt-6 rounded-2xl bg-white/[0.06] px-3.5 py-3 ring-1 ring-white/10 ring-inset">
          <p className="truncate font-display text-[17px] leading-snug font-semibold text-[#fbf3e6]">{restaurantName}</p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium">
              <span
                className={cn("size-2 rounded-full", published ? "bg-[#7fc77a] shadow-[0_0_0_3px_rgb(127_199_122/0.2)]" : "bg-saffron")}
                aria-hidden
              />
              {published ? m.overview.live : m.overview.draft}
            </span>
            <a
              href={`/${locale}/m/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-saffron hover:underline"
            >
              {m.nav.openMenu}
              <ExternalLink className="size-3" aria-hidden />
            </a>
          </div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4 [scrollbar-color:rgb(255_255_255/0.15)_transparent] [scrollbar-width:thin]" aria-label="Dashboard">
        {sections.map((s, i) => (
          <div key={i} className={cn(i > 0 && "mt-5")}>
            {s.label ? <p className="eyebrow px-3 pb-1.5 text-[#a8937a]">{s.label}</p> : null}
            <ul className="space-y-0.5">
              {s.items.map((item) => {
                const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener" : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors",
                        active ? "bg-white/[0.09] text-[#fffaf1]" : "text-[#d9c7ab] hover:bg-white/[0.05] hover:text-[#fffaf1]",
                      )}
                    >
                      {active ? <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-saffron" aria-hidden /> : null}
                      <Icon className={cn("size-[18px] shrink-0", active ? "text-saffron" : "text-[#a8937a] group-hover:text-[#e9d9c0]")} aria-hidden />
                      <span className="truncate">{item.label}</span>
                      {item.external ? <ExternalLink className="ms-auto size-3.5 opacity-50" aria-hidden /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 px-2 py-1">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-saffron/15 text-sm font-semibold text-saffron ring-1 ring-saffron/30 ring-inset">
            {(userName.trim()[0] ?? "T").toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[#fbf3e6]">{userName}</p>
            {userEmail ? (
              <p className="truncate text-xs text-[#a8937a]" dir="ltr">
                {userEmail}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <LocaleSwitch className="rounded-xl text-[#d9c7ab] hover:bg-white/[0.06] hover:text-[#fffaf1]" />
          <form action={signOutAction.bind(null, locale)}>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[#d9c7ab] hover:bg-white/[0.06] hover:text-[#fffaf1]"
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
