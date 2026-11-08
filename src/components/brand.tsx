import { cn } from "@/lib/utils";

/** Tastly wordmark: a fork-tine "T" glyph + name. Pure SVG, no external assets. */
export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight text-ink", className)}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" fill="var(--color-brand)" />
        <path
          d="M9 9.5h14M12 9.5v4.2a4 4 0 0 0 8 0V9.5M16 13.5V23"
          fill="none"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {withText ? <span className="text-[17px]">Tastly</span> : <span className="sr-only">Tastly</span>}
    </span>
  );
}
