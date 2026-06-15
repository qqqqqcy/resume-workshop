import * as React from "react";
import { HoverAction } from "@/components/ui/hover-action";

type EditActionProps = Omit<React.ComponentPropsWithoutRef<typeof HoverAction>, "icon" | "variant" | "title"> & {
  title?: string;
};

export const EditAction = React.forwardRef<HTMLButtonElement, EditActionProps>(({ title = "编辑", className = "right-10", ...props }, ref) => (
  <HoverAction ref={ref} title={title} icon="✎" variant="default" className={className} {...props} />
));
EditAction.displayName = "EditAction";
