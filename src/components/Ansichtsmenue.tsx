import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Popover } from "radix-ui";
import { useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

interface Props {
  /** Steht auf dem Knopf und sagt vorgelesen, was aufgeht. */
  name?: string;
  symbol?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Was man selten umstellt, hinter einem beschrifteten Knopf. Überall dasselbe Fenster; ein Klick daneben schließt es. */
export function Ansichtsmenue({ name = "Ansicht", symbol = <SlidersHorizontal aria-hidden="true" />, className, children }: Props) {
  const [offen, setzeOffen] = useState(false);
  return (
    <Popover.Root open={offen} onOpenChange={setzeOffen}>
      <Popover.Trigger asChild>
        <Button type="button" variant="outline" className={cn("border-input bg-card px-3 has-[>svg]:px-3 schlank:h-9 print:hidden aria-expanded:border-primary aria-expanded:bg-accent", className)}>
          {symbol}{name}<ChevronDown aria-hidden="true" className="-ml-1" />
        </Button>
      </Popover.Trigger>
      {/* Ein Klick daneben schließt nur das Menü. Sonst wählte er im Bild jemanden aus, oder das Bild finge ihn zum Verschieben ab. */}
      {offen && createPortal(<div aria-hidden="true" className="fixed inset-0 z-40 print:hidden" onClick={() => setzeOffen(false)} />, document.body)}
      <Popover.Portal>
        <Popover.Content
          aria-label={name}
          align="end"
          sideOffset={6}
          collisionPadding={8}
          // Sonst stünde gleich der Rahmen um den ersten Schalter, auch wer mit der Maus klickt, sähe ihn.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus();
          }}
          className="z-50 grid max-h-(--radix-popover-content-available-height) w-[26rem] max-w-[calc(100vw-1rem)] divide-y overflow-y-auto overscroll-contain rounded-xl border border-input bg-popover px-4 py-1 text-popover-foreground shadow-lg outline-none print:hidden"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface ZeileProps {
  name: string;
  /** Ein kurzer Satz, was sich ändert. */
  hinweis?: ReactNode;
  an: boolean;
  onAn: (an: boolean) => void;
  gesperrt?: boolean;
}

/** Ein Schalter: links Name und Erklärung, rechts immer an derselben Stelle an oder aus. */
export function Schalterzeile({ name, hinweis, an, onAn, gesperrt }: ZeileProps) {
  const id = useId();
  return (
    <div className="flex items-center gap-4">
      <Label htmlFor={id} className={cn("min-h-11 flex-1 cursor-pointer flex-col items-start justify-center gap-0.5 py-2.5 text-base leading-snug", gesperrt && "cursor-default opacity-60")}>
        {name}
        {hinweis && <span id={`${id}-h`} className="font-normal text-muted-foreground">{hinweis}</span>}
      </Label>
      <Switch id={id} aria-label={name} aria-describedby={hinweis ? `${id}-h` : undefined} checked={an} disabled={gesperrt} onCheckedChange={onAn} />
    </div>
  );
}

/** Eine Auswahl in derselben Anordnung wie `Schalterzeile`. `id` gehört dem Feld. */
export function Wahlzeile({ name, hinweis, id, children }: { name: string; hinweis?: ReactNode; id: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 py-2.5">
      <div className="min-w-0 flex-1 leading-snug">
        <Label htmlFor={id} className="text-base leading-snug">{name}</Label>
        {hinweis && <p className="text-muted-foreground">{hinweis}</p>}
      </div>
      {children}
    </div>
  );
}
