"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

type DialogContextValue = { open: boolean; onOpenChange?: (open: boolean) => void };
const DialogContext = React.createContext<DialogContextValue>({ open: false });

export function Dialog({ open, onOpenChange, children }: { open: boolean; onOpenChange?: (open: boolean) => void; children: React.ReactNode }) {
  return <DialogContext.Provider value={{ open, onOpenChange }}>{children}</DialogContext.Provider>;
}

export function DialogContent({ className, children, wide = false }: React.HTMLAttributes<HTMLDivElement> & { wide?: boolean }) {
  const { open, onOpenChange } = React.useContext(DialogContext);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange?.(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end bg-stone-950/35 backdrop-blur-sm" onClick={() => onOpenChange?.(false)}>
      <div
        role="dialog"
        aria-modal="true"
        className={cn("relative h-full w-[min(38rem,100%)] overflow-y-auto border-l border-stone-300 bg-amber-50 p-5 shadow-2xl", wide ? "w-[min(72rem,100%)]" : undefined, className)}
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" onClick={() => onOpenChange?.(false)} aria-label="关闭" className="absolute right-4 top-4 rounded-lg px-2 py-1 text-sm font-semibold text-stone-400 hover:bg-stone-900/5 hover:text-stone-900">
          ✕
        </button>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-4 border-b border-stone-200 pb-4 pr-12", className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("text-sm font-semibold tracking-[-0.01em] text-stone-950", className)} {...props} />;
}

export function DialogPortal({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function DialogOverlay(props: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} />;
}

export function DialogClose(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} />;
}
