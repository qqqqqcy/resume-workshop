import * as React from "react";
import { cn } from "@/lib/utils";

type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & {
  onValueChange?: (value: string) => void;
};

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, onValueChange, value, defaultValue, disabled, ...props }, ref) => (
    <span className="relative block w-full">
      <select
        ref={ref}
        value={value}
        defaultValue={defaultValue}
        disabled={disabled}
        onChange={(event) => onValueChange?.(event.target.value)}
        className={cn(
          "min-h-10 w-full appearance-none rounded-xl border border-[var(--app-border)] bg-[rgb(255_254_249/0.9)] px-3 py-2 pr-10 text-sm font-medium text-[var(--app-text)] shadow-sm outline-none transition-[border-color,background-color,box-shadow] hover:border-[var(--app-border-strong)] hover:bg-[var(--app-surface-strong)] focus:border-[color-mix(in_srgb,var(--app-accent),var(--app-border)_25%)] focus:bg-[var(--app-surface-strong)] focus:shadow-[0_0_0_4px_rgb(139_94_52/0.12)] disabled:cursor-not-allowed disabled:bg-[var(--app-surface-muted)] disabled:text-[var(--app-faint)]",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] text-[var(--app-faint)]" aria-hidden="true">
        ▾
      </span>
    </span>
  )
);
Select.displayName = "Select";

export function SelectTrigger({ children }: React.HTMLAttributes<HTMLDivElement>) {
  return <>{children}</>;
}

export function SelectValue({ placeholder }: { placeholder?: React.ReactNode }) {
  return placeholder ? <option value="">{placeholder}</option> : null;
}

export function SelectContent({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function SelectItem({ value, children, disabled }: { value: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <option value={value} disabled={disabled}>
      {children}
    </option>
  );
}

export function SelectGroup({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
