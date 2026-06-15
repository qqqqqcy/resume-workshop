import * as React from "react";
import { cn } from "@/lib/utils";

type LabelProps = React.LabelHTMLAttributes<HTMLLabelElement> & { asChild?: boolean };

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(({ className, asChild, children, ...props }, ref) => {
  const classes = cn("grid gap-2 text-sm font-semibold text-stone-800", className);
  if (asChild && React.isValidElement<{ className?: string }>(children)) {
    return React.cloneElement(children, { className: cn(classes, children.props.className) });
  }
  return (
    <label ref={ref} className={classes} {...props}>
      {children}
    </label>
  );
});
Label.displayName = "Label";
