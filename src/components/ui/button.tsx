import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

const buttonVariants = cva("ui-button", {
  variants: {
    variant: { default: "ui-button-default", outline: "ui-button-outline", ghost: "ui-button-ghost", dark: "ui-button-dark" },
    size: { default: "ui-button-size-default", sm: "ui-button-size-sm", lg: "ui-button-size-lg", icon: "ui-button-size-icon" },
  },
  defaultVariants: { variant: "default", size: "default" },
});

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };
