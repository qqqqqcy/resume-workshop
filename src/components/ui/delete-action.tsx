import * as React from "react";
import { HoverAction } from "@/components/ui/hover-action";

type DeleteActionProps = Omit<React.ComponentPropsWithoutRef<typeof HoverAction>, "icon" | "variant" | "title"> & {
  title?: string;
};

export const DeleteAction = React.forwardRef<HTMLButtonElement, DeleteActionProps>(({ title = "删除", className = "right-2", ...props }, ref) => (
  <HoverAction ref={ref} title={title} icon="×" variant="danger" className={className} {...props} />
));
DeleteAction.displayName = "DeleteAction";
