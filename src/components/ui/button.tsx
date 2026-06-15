import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "default" | "secondary" | "ghost" | "destructive" | "success" | "link";
type ButtonSize = "default" | "sm" | "lg" | "icon";

const variantClass: Record<ButtonVariant, string> = {
  default: "border-stone-900 bg-stone-900 text-amber-50 shadow-sm hover:border-stone-800 hover:bg-stone-800",
  secondary: "border-stone-300 bg-amber-50/85 text-stone-900 shadow-sm hover:border-stone-400 hover:bg-amber-100/85",
  ghost: "border-transparent bg-transparent text-stone-600 hover:bg-stone-900/5 hover:text-stone-950",
  destructive: "border-red-200 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100",
  success: "border-emerald-700 bg-emerald-700 text-amber-50 shadow-sm hover:border-emerald-800 hover:bg-emerald-800",
  link: "h-auto min-h-0 border-transparent bg-transparent p-0 text-stone-800 underline underline-offset-4 hover:text-stone-950",
};

const sizeClass: Record<ButtonSize, string> = {
  default: "min-h-10 px-4 py-2",
  sm: "min-h-8 rounded-lg px-3 py-1.5 text-xs",
  lg: "min-h-11 rounded-xl px-6 py-3",
  icon: "h-10 w-10 p-0",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, children, ...props }, ref) => {
    const classes = cn(
      "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-stone-500/15 disabled:pointer-events-none disabled:opacity-50",
      variantClass[variant],
      sizeClass[size],
      className
    );

    if (asChild && React.isValidElement<{ className?: string }>(children)) {
      return React.cloneElement(children, { className: cn(classes, children.props.className) });
    }

    return (
      <button ref={ref} className={classes} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
