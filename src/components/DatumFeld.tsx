import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { leseDatum, zeigeDatum } from "@/model/datum";
import type { Datum } from "@/model/typen";

function deutung(datum: Datum): string {
  const anzeige = zeigeDatum(datum);
  switch (datum.art) {
    case "freitext":
      return "Kein erkanntes Datum. Der Text bleibt genau so stehen.";
    case "genau":
      return datum.von?.t ? `Verstanden als ${anzeige}` : `Verstanden als ${anzeige}, genauer Tag unbekannt`;
    default:
      return `Verstanden als „${anzeige}“`;
  }
}

/** Freies Datumsfeld, das sofort zeigt, wie die Eingabe verstanden wurde. */
export function DatumFeld({ beschriftung, wert, onWert }: { beschriftung: string; wert: string; onWert: (w: string) => void }) {
  const id = useId();
  const datum = leseDatum(wert);
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{beschriftung}</Label>
      <Input
        id={id}
        value={wert}
        onChange={(e) => onWert(e.target.value)}
        aria-describedby={`${id}-deutung`}
        autoComplete="off"
      />
      <p id={`${id}-deutung`} aria-live="polite" className="leading-snug text-muted-foreground">
        {datum ? deutung(datum) : "Zum Beispiel 4.5.1922, 1922 oder um 1900"}
      </p>
    </div>
  );
}
