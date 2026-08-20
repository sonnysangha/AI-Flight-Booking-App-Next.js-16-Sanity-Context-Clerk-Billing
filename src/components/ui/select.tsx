"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "./cn";

export const Select = SelectPrimitive.Root;
export const SelectGroup = SelectPrimitive.Group;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Trigger>) {
  return <SelectPrimitive.Trigger className={cn("ui-select-trigger", className)} {...props}>{children}<SelectPrimitive.Icon asChild><ChevronDown size={16} /></SelectPrimitive.Icon></SelectPrimitive.Trigger>;
}
export function SelectContent({ className, children, position = "popper", ...props }: ComponentProps<typeof SelectPrimitive.Content>) {
  return <SelectPrimitive.Portal><SelectPrimitive.Content className={cn("ui-select-content", className)} position={position} {...props}><SelectPrimitive.ScrollUpButton className="ui-select-scroll"><ChevronUp size={16} /></SelectPrimitive.ScrollUpButton><SelectPrimitive.Viewport className="ui-select-viewport">{children}</SelectPrimitive.Viewport><SelectPrimitive.ScrollDownButton className="ui-select-scroll"><ChevronDown size={16} /></SelectPrimitive.ScrollDownButton></SelectPrimitive.Content></SelectPrimitive.Portal>;
}
export function SelectLabel({ className, ...props }: ComponentProps<typeof SelectPrimitive.Label>) { return <SelectPrimitive.Label className={cn("ui-select-label", className)} {...props} />; }
export function SelectItem({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Item>) {
  return <SelectPrimitive.Item className={cn("ui-select-item", className)} {...props}><span className="ui-select-check"><SelectPrimitive.ItemIndicator><Check size={15} /></SelectPrimitive.ItemIndicator></span><SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText></SelectPrimitive.Item>;
}
export const SelectSeparator = SelectPrimitive.Separator;
