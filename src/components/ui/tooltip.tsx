import * as React from "react"
import { cn } from "cn"
import { Tooltip as TooltipPrimitive } from "radix-ui"

/** Kurzes Schild beim Darüberfahren mit der Maus oder beim Ansteuern mit der Tastatur; beim Antippen erscheint es nicht. */
function Tooltip({ text, children, className }: { text: React.ReactNode; children: React.ReactElement; className?: string }) {
  return (
    <TooltipPrimitive.Provider delayDuration={150} skipDelayDuration={100}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            data-slot="tooltip-content"
            sideOffset={4}
            collisionPadding={8}
            className={cn("pointer-events-none z-50 max-w-72 rounded-md border bg-popover px-3 py-2 leading-snug text-popover-foreground shadow-md print:hidden", className)}
          >
            {text}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}

export { Tooltip }
