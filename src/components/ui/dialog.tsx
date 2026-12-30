import * as React from "react"
import { cn } from "cn"
import { XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { Button } from "@/components/ui/button"
import { Verwerfen } from "@/components/Verwerfen"
import { feldstand, FensterschutzKontext } from "@/lib/fensterschutz"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  )
}

/** Merkt sich, wo man vor dem Fenster war; steht darin an erster Stelle, also noch bevor ein Feld den Fokus bekommt. */
function Herkunft({ merke }: { merke: (von: Element | null) => void }) {
  React.useLayoutEffect(() => merke(document.activeElement), [merke])
  return null
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
}) {
  const inhalt = React.useRef<HTMLDivElement>(null)
  const davor = React.useRef<Element>(null)
  const merkeHerkunft = React.useCallback((von: Element | null) => void (davor.current = von), [])
  const kreuz = React.useRef<HTMLButtonElement>(null)
  const getippt = React.useRef(false)
  /** Die Felder, bevor jemand sie berührt hat: Wer Getipptes wieder löscht, wird nicht gefragt. */
  const vorher = React.useRef<{ formular: HTMLFormElement; felder: string }>(null)
  /** Was nach „Verwerfen“ geschieht. */
  const danach = React.useRef<() => void>(null)
  const darfZu = React.useRef(false)
  const merkeVorher = (e: React.SyntheticEvent) => {
    const formular = (e.target as HTMLElement).closest("form")
    if (!formular || !inhalt.current?.contains(formular)) return
    // „Noch ein Kind“: Das vorige ist gespeichert, das Formular beginnt neu.
    const neueRunde = formular.hasAttribute("data-runde") && vorher.current && vorher.current.formular !== formular
    if (neueRunde) getippt.current = false
    if (!vorher.current || neueRunde) vorher.current = { formular, felder: feldstand(formular) }
  }
  const [frage, setzeFrage] = React.useState(false)
  /** Der Knopf, der das Formular absendet. Fehlt, solange er gesperrt ist, etwa weil eine Angabe fehlt. */
  const [absenden, setzeAbsenden] = React.useState<{ knopf: HTMLButtonElement; wort: string }>()
  /** Kreuz, Esc und „Abbrechen“ fragen nach, wenn schon etwas eingegeben ist. Was nicht getippt wird, meldet das Formular mit `data-geaendert`. */
  const mussFragen = (dann: () => void): boolean => {
    const formular = inhalt.current?.querySelector("form")
    if (!formular) return false
    const unveraendert = vorher.current?.formular === formular && vorher.current.felder === feldstand(formular)
    if (!(getippt.current && !unveraendert) && !formular.hasAttribute("data-geaendert")) return false
    danach.current = dann
    // Wer abbricht, soll nicht das Löschen oder Lösen als Hauptknopf angeboten bekommen.
    const knopf = formular.querySelector<HTMLButtonElement>("button[type=submit]:not(:disabled, [data-variant=destructive])")
    setzeAbsenden(knopf ? { knopf, wort: knopf.textContent.trim() } : undefined)
    setzeFrage(true)
    return true
  }
  const schliesse = () => {
    darfZu.current = true
    kreuz.current?.click()
    darfZu.current = false
  }
  const haltAuf = (e: { preventDefault: () => void }) => {
    if (!darfZu.current && mussFragen(schliesse)) e.preventDefault()
  }
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={inhalt}
        data-slot="dialog-content"
        // Ein Klick daneben würfe sonst wortlos weg, was schon eingegeben ist.
        onInteractOutside={(e) => inhalt.current?.querySelector("form") && e.preventDefault()}
        onEscapeKeyDown={showCloseButton ? haltAuf : undefined}
        // Suchfelder zählen nicht; und React meldet auch, was in einem Fenster über diesem geschieht.
        onChange={(e) => {
          const feld = e.target as HTMLElement
          if (inhalt.current?.contains(feld) && feld.closest("form") && !feld.closest("[cmdk-root]")) getippt.current = true
        }}
        // Die meisten Fenster haben keinen `DialogTrigger`; ohne das stünde man mit der Tastatur danach wieder am Seitenanfang.
        onCloseAutoFocus={(e) => {
          if (!(davor.current instanceof HTMLElement) || !davor.current.isConnected || davor.current === document.body) return
          e.preventDefault()
          davor.current.focus({ preventScroll: true })
        }}
        onFocusCapture={merkeVorher}
        onPointerDownCapture={merkeVorher}
        className={cn(
          "fixed top-[50%] left-[50%] z-50 grid max-h-[calc(100dvh-2rem)] w-full overflow-y-auto max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border bg-background p-6 shadow-lg duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-lg",
          className
        )}
        {...props}
      >
        <Herkunft merke={merkeHerkunft} />
        <FensterschutzKontext value={(dann) => void (mussFragen(dann) || dann())}>{children}</FensterschutzKontext>
        {showCloseButton && (
          <DialogPrimitive.Close
            ref={kreuz}
            onClick={haltAuf}
            data-slot="dialog-close"
            className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-lg ring-offset-background transition-opacity hover:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring outline-none disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5"
          >
            <XIcon />
            <span className="sr-only">Schließen</span>
          </DialogPrimitive.Close>
        )}
        <Verwerfen
          offen={frage}
          // Über den Knopf, damit alle Prüfungen des Formulars gelten; fehlt etwas, bleibt das Fenster offen und sagt es.
          speichern={absenden && { wort: absenden.wort, tu: () => {
            setzeFrage(false)
            absenden.knopf.click()
          } }}
          onBleiben={() => setzeFrage(false)}
          onVerwerfen={() => {
            setzeFrage(false)
            danach.current?.()
          }}
        />
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Schließen</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("pr-10 font-serif text-2xl leading-tight font-semibold", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-base text-muted-foreground", className)}
      {...props}
    />
  )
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
