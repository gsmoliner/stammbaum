import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { useId } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { stelleRichtungEin, useRichtung } from "@/lib/richtung";
import { cn } from "@/lib/utils";
import { RICHTUNGEN, type Richtung } from "@/model/richtung";

const auswahl = RICHTUNGEN.map((r) => <NativeSelectOption key={r.wert} value={r.wert}>{r.name}</NativeSelectOption>);

const PFEIL = { runter: ArrowDown, hoch: ArrowUp, rechts: ArrowRight, links: ArrowLeft };

/** Von den Vorfahren zu den Nachkommen. `leiste`: in der Zeile über dem Baum, dort bei wenig Platz nur ein Pfeil. */
export function Richtungswahl({ className, leiste }: { className?: string; leiste?: boolean }) {
  const id = useId();
  const richtung = useRichtung();
  const Pfeil = PFEIL[richtung];
  return (
    <div className={cn("flex items-center gap-2 print:hidden", className)}>
      <Label htmlFor={id} className={cn("text-base", leiste && "sr-only")}>Richtung</Label>
      <div className="group/richtung relative" title={leiste ? "Richtung" : undefined}>
        <NativeSelect id={id} className={cn(leiste && "schlank:h-9 schlank:py-1 @max-6xl:w-11 @max-6xl:opacity-0")} value={richtung} onChange={(e) => stelleRichtungEin(e.target.value as Richtung)}>{auswahl}</NativeSelect>
        {/* Liegt über der Auswahl, die darunter weiter anklickbar bleibt. */}
        {leiste && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 hidden items-center justify-center rounded-md border border-input bg-card group-has-[select:focus-visible]/richtung:ring-[3px] group-has-[select:focus-visible]/richtung:ring-ring @max-6xl:flex">
            <Pfeil className="size-5" />
          </span>
        )}
      </div>
    </div>
  );
}
