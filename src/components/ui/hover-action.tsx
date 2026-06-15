import * as React from "react";
import { cn } from "@/lib/utils";

type HoverActionVariant = "default" | "danger";
type HoverActionProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  label: string;
  title?: string;
  icon?: React.ReactNode;
  variant?: HoverActionVariant;
  confirmMessage?: string;
};

const variantClass: Record<HoverActionVariant, string> = {
  default:
    "border-[var(--app-border)] bg-[var(--app-surface-strong)]/95 text-[var(--app-muted)] hover:border-[var(--app-border-strong)] hover:bg-[var(--app-surface-strong)] hover:text-[var(--app-text)] focus-visible:ring-stone-500/15",
  danger:
    "border-rose-200 bg-rose-50/95 text-rose-700 hover:border-rose-300 hover:bg-rose-100 hover:text-rose-800 focus-visible:ring-rose-500/15",
};

export const HoverAction = React.forwardRef<HTMLButtonElement, HoverActionProps>(
  ({ className, label, title, icon = "•", variant = "default", confirmMessage, onClick, ...props }, ref) => {
    const handleClick: React.MouseEventHandler<HTMLButtonElement> = (event) => {
      event.stopPropagation();
      if (confirmMessage && !window.confirm(confirmMessage)) return;
      onClick?.(event);
    };

    return (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        title={title ?? label}
        onClick={handleClick}
        className={cn(
          "absolute top-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full border text-sm font-bold leading-none opacity-0 shadow-sm backdrop-blur transition-[opacity,transform,background-color,border-color,color] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-4 group-hover:opacity-100 group-focus-within:opacity-100",
          variantClass[variant],
          className
        )}
        {...props}
      >
        <span aria-hidden="true">{icon}</span>
      </button>
    );
  }
);
HoverAction.displayName = "HoverAction";
