import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";

import { cn } from "@/lib/utils";

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      // Slide switch in a dark slot; the slot glows green when on
      "sonar-slide peer inline-flex h-8 w-[60px] shrink-0 cursor-pointer items-center rounded-[4px] p-[3px] transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sonar-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d211e] disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className={cn(
        "sonar-slide-cap pointer-events-none block h-[26px] w-[26px] rounded-[3px] transition-transform data-[state=checked]:translate-x-[28px] data-[state=unchecked]:translate-x-0",
      )}
    />
  </SwitchPrimitives.Root>
));
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
