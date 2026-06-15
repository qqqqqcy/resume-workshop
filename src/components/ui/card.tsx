import * as React from "react";
import { cn } from "@/lib/utils";

type CardProps<T extends React.ElementType = "div"> = React.ComponentPropsWithoutRef<T> & { as?: T };

export function Card<T extends React.ElementType = "div">({ as, className, ...props }: CardProps<T>) {
  const Comp = as ?? "div";
  return <Comp className={cn("rounded-2xl border border-stone-200 bg-amber-50/75 shadow-sm backdrop-blur", className)} {...props} />;
}

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-5", className)} {...props} />
));
CardHeader.displayName = "CardHeader";

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(({ className, ...props }, ref) => (
  <h3 ref={ref} className={cn("text-sm font-semibold tracking-[-0.01em] text-stone-950", className)} {...props} />
));
CardTitle.displayName = "CardTitle";

export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("text-sm text-stone-500", className)} {...props} />
));
CardDescription.displayName = "CardDescription";

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-5", className)} {...props} />
));
CardContent.displayName = "CardContent";
