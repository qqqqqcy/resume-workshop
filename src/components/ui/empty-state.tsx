import * as React from "react";
import { cn } from "@/lib/utils";

export function EmptyState({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-dashed border-stone-300 bg-amber-50/55 p-5 text-sm leading-7 text-stone-500", className)} {...props} />;
}
