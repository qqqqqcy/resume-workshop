import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "min-h-10 w-full rounded-xl border border-stone-300 bg-amber-50/80 px-3 py-2 text-sm text-stone-950 shadow-sm outline-none transition-colors placeholder:text-stone-400 focus:border-stone-500 focus:ring-4 focus:ring-stone-500/10 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
