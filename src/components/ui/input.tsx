import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded border-0 bg-[#070707] px-3 py-2 font-label text-base tracking-[0.08em] text-sonar-phosphor shadow-[inset_0_2px_6px_rgba(0,0,0,1)] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-sonar-phosphor/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sonar-amber disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
