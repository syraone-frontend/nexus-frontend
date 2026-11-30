import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({
  className,
  type,
  ...props
}) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-[42px] w-full min-w-0 rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3.5 py-1 text-base text-sy-text transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-semibold file:text-sy-text placeholder:text-sy-muted focus-visible:border-sy-text focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-sy-bad md:text-sm",
        className
      )}
      {...props} />
  );
}

export { Input }
