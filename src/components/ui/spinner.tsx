import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-stone-300 border-t-stone-800", className)} />;
}
