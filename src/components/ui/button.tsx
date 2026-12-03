import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.98]",
  {
    variants: {
      variant: {
        // The console is the only look now: rubber keys and backlit buttons
        default: "sonar-btn sonar-btn-lit font-stencil tracking-[0.12em] uppercase",
        destructive: "sonar-btn sonar-btn-danger font-stencil tracking-[0.12em] uppercase",
        outline: "sonar-key font-stencil tracking-[0.12em] uppercase",
        secondary: "sonar-key font-stencil tracking-[0.12em] uppercase",
        ghost: "rounded-md font-label tracking-[0.12em] uppercase text-sonar-dim hover:text-sonar-text hover:bg-white/5",
        link: "text-sonar-amber underline-offset-4 hover:underline",
        echo: "rounded-full bg-echo-ping text-primary-foreground hover:bg-echo-ping/90 shadow-[0_0_20px_hsl(var(--echo-ping)/0.3)] hover:shadow-[0_0_30px_hsl(var(--echo-ping)/0.5)] motion-smooth",
      },
      size: {
        default: "h-10 px-4 py-2 min-h-[44px]",
        sm: "h-9 px-3 min-h-[44px]",
        lg: "h-11 px-8",
        icon: "h-10 w-10 min-h-[44px] min-w-[44px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
