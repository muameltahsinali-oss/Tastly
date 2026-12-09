import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Slot } from "radix-ui";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const variants = {
  primary:
    "bg-brand text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(125_31_25/0.3)] hover:bg-brand-hover active:translate-y-px disabled:bg-brand/45 disabled:shadow-none",
  secondary:
    "bg-surface text-ink border border-line-strong shadow-xs hover:border-ink/25 hover:bg-[#fffaf1] active:translate-y-px disabled:text-muted",
  ghost: "text-ink-soft hover:bg-sunken hover:text-ink disabled:text-muted",
  danger: "bg-danger text-white shadow-xs hover:bg-danger/90 active:translate-y-px disabled:bg-danger/50",
  dark: "bg-char text-[#fbf3e6] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] hover:bg-char-soft active:translate-y-px disabled:bg-char/50",
  saffron: "bg-saffron text-char shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] hover:bg-[#dc952c] active:translate-y-px disabled:opacity-50",
  link: "text-brand underline-offset-4 hover:underline px-0 h-auto",
} as const;

const sizes = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-[10px]",
  md: "h-10 px-4 text-sm gap-2 rounded-[11px]",
  lg: "h-12 px-6 text-[15px] gap-2 rounded-[13px]",
  xl: "h-14 px-7 text-base gap-2.5 rounded-[14px]",
  icon: "h-9 w-9 rounded-[10px]",
} as const;

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
  asChild?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, disabled, asChild, children, type, ...props },
  ref,
) {
  const classes = cn(
    "inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 select-none",
    "disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    variants[variant],
    sizes[size],
    className,
  );
  if (asChild) {
    return (
      <Slot.Root ref={ref} className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
});
