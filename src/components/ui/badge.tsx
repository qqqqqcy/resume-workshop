import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "secondary" | "tailored" | "success" | "warning" | "destructive" | "code";

const variantClass: Record<BadgeVariant, string> = {
  default: "border-stone-300 bg-amber-100/75 text-stone-800",
  secondary: "border-stone-300 bg-stone-100/65 text-stone-600",
  tailored: "border-violet-200 bg-violet-50 text-violet-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-300 bg-amber-100 text-amber-800",
  destructive: "border-red-200 bg-red-50 text-red-700",
  code: "border-stone-300 bg-stone-100/70 font-mono text-stone-800",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return <span className={cn("inline-flex items-center justify-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold leading-5", variantClass[variant], className)} {...props} />;
}
