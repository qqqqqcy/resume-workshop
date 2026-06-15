import * as React from "react";
import { cn } from "@/lib/utils";

type AlertVariant = "default" | "destructive" | "warning";

const variantClass: Record<AlertVariant, string> = {
  default: "border-stone-300 bg-amber-50/70 text-stone-800",
  destructive: "border-red-200 bg-red-50 text-red-800",
  warning: "border-amber-300 bg-amber-100/70 text-amber-900",
};

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
}

export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(({ className, variant = "default", ...props }, ref) => (
  <div ref={ref} role="alert" className={cn("rounded-xl border px-4 py-3 text-sm leading-6", variantClass[variant], className)} {...props} />
));
Alert.displayName = "Alert";
