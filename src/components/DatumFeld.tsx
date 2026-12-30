import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { leseDatum, pruefeEingabe, pruefeReihenfolge, zeigeDatum } from "@/model/datum";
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

interface Props {
  beschriftung: string;
  wert: string;
  onWert: (w: string) => void;
  /** Beim Tod die Geburt, damit eine vertauschte Reihenfolge gleich auffällt. */
  geburt?: string;
  /** Bei der Geburt der Tod. */
  tod?: string;
}

/** Freies Datumsfeld, das sofort zeigt, wie die Eingabe verstanden wurde. Hinweise halten nie vom Speichern ab. */
export function DatumFeld({ beschriftung, wert, onWert, geburt, tod }: Props) {
  const id = useId();
  const datum = leseDatum(wert);
  const versehen = pruefeEingabe(wert);
  const hinweis = versehen?.hinweis ?? pruefeReihenfolge(wert, { geburt, tod });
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
        {hinweis ? <span className="font-medium text-foreground">{hinweis}</span> : datum ? deutung(datum) : "Zum Beispiel 4.5.1922, 1922 oder um 1900"}
      </p>
      {versehen?.statt && (
        <Button type="button" variant="outline" className="justify-self-start border-input bg-card" data-knopf="Datum so übernehmen" onClick={() => onWert(versehen.statt!)}>Ja, {versehen.statt}</Button>
      )}
    </div>
  );
}
