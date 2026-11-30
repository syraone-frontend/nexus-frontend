import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

function Dialog({
  ...props
}) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({
  ...props
}) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({
  ...props
}) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({
  ...props
}) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-[var(--sy-backdrop)] duration-300 supports-backdrop-filter:backdrop-blur-[6px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 data-closed:duration-200",
        className
      )}
      {...props} />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}) {
  const { t } = useTranslation("common");
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-[26px] border border-sy-rim bg-sy-solid p-[22px] text-sm text-sy-text shadow-[var(--sy-shadow-pop)] duration-200 outline-none sm:max-w-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-97 data-open:slide-in-from-bottom-[18px] data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-98 max-[760px]:top-auto max-[760px]:bottom-0 max-[760px]:inset-x-0 max-[760px]:mx-auto max-[760px]:max-w-none! max-[760px]:max-h-[88dvh] max-[760px]:translate-x-0 max-[760px]:translate-y-0 max-[760px]:overflow-y-auto max-[760px]:rounded-t-[28px] max-[760px]:rounded-b-none max-[760px]:border-b-0 max-[760px]:px-[18px] max-[760px]:pt-[26px] max-[760px]:pb-[max(18px,env(safe-area-inset-bottom))] max-[760px]:data-open:zoom-in-100 max-[760px]:data-open:slide-in-from-bottom-20 max-[760px]:data-closed:zoom-out-100 max-[760px]:data-closed:slide-out-to-bottom-16 max-[760px]:before:absolute max-[760px]:before:top-2.5 max-[760px]:before:left-1/2 max-[760px]:before:h-1 max-[760px]:before:w-9 max-[760px]:before:-translate-x-1/2 max-[760px]:before:rounded-full max-[760px]:before:bg-sy-line-2 max-[760px]:before:content-['']",
          className
        )}
        {...props}>
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button variant="ghost" className="absolute top-3 end-3" size="icon-sm" />
            }>
            <XIcon />
            <span className="sr-only">{t("close")}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

function DialogHeader({
  className,
  ...props
}) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 pe-9", className)}
      {...props} />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-[22px] -mb-[22px] flex flex-col-reverse gap-2 rounded-b-[26px] border-t border-sy-line px-[22px] py-[18px] sm:flex-row sm:justify-end max-[760px]:sticky max-[760px]:bottom-0 max-[760px]:-mx-[18px] max-[760px]:-mb-[max(18px,env(safe-area-inset-bottom))] max-[760px]:rounded-none max-[760px]:bg-sy-solid max-[760px]:px-[18px] max-[760px]:pb-[max(18px,env(safe-area-inset-bottom))] max-[760px]:*:w-full",
        className
      )}
      {...props}>
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({
  className,
  ...props
}) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("font-heading text-[20px] leading-tight font-bold tracking-[-.015em] text-sy-text", className)}
      {...props} />
  );
}

function DialogDescription({
  className,
  ...props
}) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-[13.5px] text-sy-muted *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-sy-text",
        className
      )}
      {...props} />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
