import { Kasten } from "@/components/Kasten";
import { PersonenZuordnung } from "@/components/PersonenZuordnung";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Lebende } from "@/model/auszug";
import type { Person } from "@/model/typen";

const STUFEN: [Lebende, string, string][] = [
  ["name", "Nur Geburtsdatum und Alter", "Geburtsort, Hochzeit und Beruf bleiben verborgen."],
  ["daten", "Auch Lebensdaten", "Dazu Geburtsort, Hochzeit und Beruf."],
  ["alles", "Alles Freigegebene", "Dazu auch Lebensgeschichten, die du unten auswählst."],
];

interface Props {
  /** Lebende, die der Link zeigt. */
  lebende: Person[];
  stufe: Lebende;
  geburtstage: boolean;
  onWahl: (stufe: Lebende, geburtstage: boolean) => void;
  ausgenommen: string[];
  onAusgenommen: (ids: string[]) => void;
}

/** Was Gäste von Lebenden sehen. Gilt nur für diesen einen Link. */
export function Lebendewahl({ lebende, stufe, geburtstage, onWahl, ausgenommen, onAusgenommen }: Props) {
  return (
    <Kasten titel="Was sehen Gäste von Lebenden?">
      <p>Immer Name, Foto und Verwandtschaft. Derzeit {lebende.length === 1 ? "gilt 1 Person" : `gelten ${lebende.length} Personen`} als lebend, im Zweifel auch, wer kein Sterbedatum hat.</p>
      <div className="mt-2 flex min-h-11 items-center gap-3">
        <Switch id="geburtstage" checked={geburtstage} onCheckedChange={(an) => onWahl("name", an)} />
        <Label htmlFor="geburtstage" className="flex min-h-11 items-center text-base font-semibold">Geburtsdaten von Lebenden zeigen</Label>
      </div>
      {geburtstage && (
        <>
          <fieldset className="mt-1">
            <legend className="sr-only">Wie viel sehen Gäste von Lebenden?</legend>
            {STUFEN.map(([wert, name, dazu]) => (
              <Label key={wert} className="min-h-11 items-start gap-3 py-2 text-base leading-snug font-normal">
                <input type="radio" name="lebende" className="mt-0.5 size-5 shrink-0 accent-primary" checked={stufe === wert} onChange={() => onWahl(wert, true)} />
                <span><span className="block font-semibold">{name}</span>{dazu}</span>
              </Label>
            ))}
          </fieldset>
          <p className="mt-3 rounded-lg border-2 border-warten-rand bg-warten/50 px-4 py-3">
            Wer Link und Passwort hat, sieht alle Geburtsdaten, auch die von Kindern{stufe !== "name" && ", dazu alles hier Gewählte"}, und kann sie weitergeben. Abschalten holt nichts
            zurück, was schon jemand gesehen hat. Adressen und Telefonnummern von Lebenden zeigt der Link nie{stufe === "alles" && ", außer sie stehen in einer Geschichte"}.
          </p>
          <h3 className="mt-5 font-serif text-xl font-semibold">Wer möchte das nicht?</h3>
          <p>Von diesen Personen bleibt es bei Name, Foto und Verwandtschaft.{stufe === "alles" && " Geschichten, die sie nennen, stehen unter „Bitte erst lesen“."}</p>
          <PersonenZuordnung personIds={ausgenommen} onPersonIds={onAusgenommen} auswahl={lebende} hinzufuegen="Person ausnehmen" entfernen="nicht mehr ausnehmen" />
        </>
      )}
    </Kasten>
  );
}
