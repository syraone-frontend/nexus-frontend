import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  // Syra §9.1: pill controls, 600 13.5px, hover by brightness/fill, disabled .45.
  // Focus uses the global :focus-visible outline (index.css), no glow ring.
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-[13.5px] font-semibold whitespace-nowrap transition-[background-color,border-color,color,filter,opacity] duration-150 outline-none focus-visible:[outline:2px_solid_var(--sy-text)] focus-visible:outline-offset-2 select-none active:not-aria-[haspopup]:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-sy-bad [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-sy-ink text-sy-on-ink hover:brightness-[1.15] dark:hover:brightness-[.92] aria-expanded:brightness-[1.15] dark:aria-expanded:brightness-[.92]",
        outline:
          "border-sy-line-2 bg-sy-glass text-sy-text hover:bg-sy-glass-2 aria-expanded:bg-sy-glass-2",
        secondary:
          "border-sy-line-2 bg-sy-glass text-sy-text hover:bg-sy-glass-2 aria-expanded:bg-sy-glass-2",
        ghost:
          "bg-transparent text-sy-text hover:bg-sy-well aria-expanded:bg-sy-well",
        destructive:
          "bg-[color-mix(in_srgb,var(--sy-tomato)_86%,var(--sy-brand-square))] text-sy-on-tomato hover:brightness-110 dark:hover:brightness-[.92]",
        link: "rounded-none text-sy-text underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-[42px] pointer-coarse:h-11 gap-2 px-[18px] has-data-[icon=inline-end]:pe-3.5 has-data-[icon=inline-start]:ps-3.5",
        xs: "h-7 pointer-coarse:h-11 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-[34px] pointer-coarse:h-11 gap-1.5 px-3.5 text-[12.5px] [html[lang=ar]_&]:text-[14px] has-data-[icon=inline-end]:pe-2.5 has-data-[icon=inline-start]:ps-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 gap-2 px-6 has-data-[icon=inline-end]:pe-5 has-data-[icon=inline-start]:ps-5",
        icon: "size-10 pointer-coarse:size-11",
        "icon-xs":
          "size-7 pointer-coarse:size-11 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-8 pointer-coarse:size-11",
        "icon-lg": "size-12",
      },
    },
    compoundVariants: [
      // Icon-only ghost buttons read as §9.1 .ibtn: hairline circle.
      { variant: "ghost", size: ["icon", "icon-lg"], className: "border-sy-line-2" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props} />
  );
}

export { Button }
