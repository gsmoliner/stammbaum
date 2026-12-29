import { useId } from "react";
import { Wahlzeile } from "@/components/Ansichtsmenue";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { stelleRichtungEin, useRichtung } from "@/lib/richtung";
import { cn } from "@/lib/utils";
import { RICHTUNGEN, type Richtung } from "@/model/richtung";

const auswahl = RICHTUNGEN.map((r) => <NativeSelectOption key={r.wert} value={r.wert}>{r.name}</NativeSelectOption>);

/** Von den Vorfahren zu den Nachkommen. `zeile`: im Menü „Ansicht“ samt Erklärung. */
export function Richtungswahl({ className, zeile }: { className?: string; zeile?: boolean }) {
  const id = useId();
  const richtung = useRichtung();
  const feld = <NativeSelect id={id} value={richtung} onChange={(e) => stelleRichtungEin(e.target.value as Richtung)}>{auswahl}</NativeSelect>;
  if (zeile) return <Wahlzeile id={id} name="Richtung" hinweis={`Die Ältesten stehen ${RICHTUNGEN.find((r) => r.wert === richtung)!.aelteste}.`}>{feld}</Wahlzeile>;
  return (
    <div className={cn("flex items-center gap-2 print:hidden", className)}>
      <Label htmlFor={id} className="text-base">Richtung</Label>
      {feld}
    </div>
  );
}
