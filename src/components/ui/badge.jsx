import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-[9px] py-[3px] text-[11px] leading-[1.25] font-bold tracking-[.01em] whitespace-nowrap tabular-nums transition-colors has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 aria-invalid:border-sy-bad [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-sy-pine text-sy-on-pine [a]:hover:brightness-110",
        secondary:
          "border-sy-rim bg-[var(--sy-plain)] text-[var(--sy-on-plain)] [a]:hover:bg-sy-glass-2",
        destructive:
          "bg-[color-mix(in_srgb,var(--sy-tomato)_86%,var(--sy-brand-square))] text-sy-on-tomato [a]:hover:brightness-110",
        outline:
          "border-sy-line-2 bg-transparent text-sy-text [a]:hover:bg-sy-well",
        ghost:
          "text-sy-muted hover:bg-sy-well hover:text-sy-text",
        link: "text-sy-text underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps({
      className: cn(badgeVariants({ variant }), className),
    }, props),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge }
