import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-extrabold uppercase transition-all disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  {
    variants: {
      variant: {
        fire: "bg-primary text-primary-foreground shadow-fire hover:-translate-y-0.5 hover:brightness-110",
        default: "bg-primary text-primary-foreground shadow-fire hover:brightness-110",
        outline: "border border-border bg-card/70 text-foreground hover:border-primary hover:text-primary",
        green: "bg-success text-success-foreground shadow-green hover:-translate-y-0.5 hover:brightness-110",
        danger: "bg-destructive text-destructive-foreground hover:brightness-110",
        destructive: "bg-destructive text-destructive-foreground hover:brightness-110",
        secondary: "bg-secondary text-secondary-foreground hover:brightness-110",
        ghost: "text-muted-foreground hover:bg-secondary hover:text-foreground",
        link: "h-auto px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-4",
        lg: "h-14 px-6 text-base",
        icon: "size-10 px-0",
      },
    },
    defaultVariants: { variant: "fire", size: "default" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});