import { MoveDown, MoveLeft, MoveRight, MoveUp } from "lucide-react";
import { useId } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { stelleRichtungEin, useRichtung } from "@/lib/richtung";
import { cn } from "@/lib/utils";
import { RICHTUNGEN, type Richtung } from "@/model/richtung";

const PFEIL = { runter: MoveDown, hoch: MoveUp, rechts: MoveRight, links: MoveLeft };

const auswahl = RICHTUNGEN.map((r) => <NativeSelectOption key={r.wert} value={r.wert}>{r.name}</NativeSelectOption>);

/** Von den Vorfahren zu den Nachkommen. */
export function Richtungswahl({ className, beschriftung }: { className?: string; beschriftung?: string }) {
  const id = useId();
  return (
    <div className={cn("flex items-center gap-2 print:hidden", className)}>
      <Label htmlFor={id} className={cn("text-base", beschriftung)}>Richtung</Label>
      <NativeSelect id={id} value={useRichtung()} onChange={(e) => stelleRichtungEin(e.target.value as Richtung)}>{auswahl}</NativeSelect>
    </div>
  );
}

/** Rund am Bildrand fürs Handy: Über dem Pfeil liegt unsichtbar die Auswahl des Geräts. */
export function RichtungRund({ className }: { className?: string }) {
  const richtung = useRichtung();
  const Pfeil = PFEIL[richtung];
  return (
    <div className={cn("relative size-11 rounded-full p-1 has-focus-visible:ring-[3px] has-focus-visible:ring-ring", className)}>
      <span className="flex size-full items-center justify-center rounded-full border border-input bg-card shadow-md"><Pfeil aria-hidden="true" className="size-5" /></span>
      <select
        aria-label="Richtung"
        value={richtung}
        onChange={(e) => stelleRichtungEin(e.target.value as Richtung)}
        className="absolute inset-0 size-full cursor-pointer rounded-full text-lg opacity-0"
      >
        {auswahl}
      </select>
    </div>
  );
}
