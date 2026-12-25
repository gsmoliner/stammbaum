import { useId } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { stelleRichtungEin, useRichtung } from "@/lib/richtung";
import { cn } from "@/lib/utils";
import { RICHTUNGEN, type Richtung } from "@/model/richtung";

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
