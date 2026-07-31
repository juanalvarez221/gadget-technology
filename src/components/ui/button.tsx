import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-electric text-background font-semibold hover:bg-gt-yellow-hover hover:shadow-[0_0_20px_rgba(245,196,0,0.3)] shadow-lg shadow-electric/20",
        secondary: "bg-surface border border-border text-foreground hover:bg-surface/80",
        outline: "border border-border bg-transparent hover:bg-surface/50 text-foreground",
        ghost: "hover:bg-surface/60 text-foreground",
        cyan: "bg-cyan/10 text-cyan border border-cyan/30 hover:bg-cyan/20",
        gadget: "bg-gadget/10 text-gadget border border-gadget/30 hover:bg-gadget/20",
      },
      size: {
        default: "h-11 px-4 py-2 touch-manipulation",
        sm: "h-10 rounded-md px-3 text-xs touch-manipulation",
        lg: "h-12 rounded-lg px-6 text-base touch-manipulation",
        icon: "h-11 w-11 touch-manipulation",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
