import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";

import { cn } from "@/lib/utils";

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn("relative flex w-full touch-none select-none items-center", className)}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-sm bg-[#070707] shadow-[inset_0_1px_3px_rgba(0,0,0,1)]">
      <SliderPrimitive.Range className="absolute h-full bg-sonar-amber/70" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="sonar-fader-cap block h-7 w-4 rounded-[3px] cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sonar-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d211e] disabled:pointer-events-none disabled:opacity-50" />
  </SliderPrimitive.Root>
));
Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };
