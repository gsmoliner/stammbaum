import { Kasten } from "@/components/Kasten";
import { PersonenZuordnung } from "@/components/PersonenZuordnung";
import { Label } from "@/components/ui/label";
import type { Lebende } from "@/model/auszug";
import type { Person } from "@/model/typen";

const STUFEN: [Lebende, string, string][] = [
  ["name", "Nur Name, Foto und Verwandtschaft", "Die sichere Wahl."],
  ["daten", "Auch Lebensdaten", "Dazu Geburtstag, Geburtsort, Hochzeit und Beruf."],
  ["alles", "Alles Freigegebene", "Dazu auch Lebensgeschichten, die du unten auswählst."],
];

interface Props {
  /** Lebende, die der Link zeigt. */
  lebende: Person[];
  stufe: Lebende;
  onStufe: (stufe: Lebende) => void;
  ausgenommen: string[];
  onAusgenommen: (ids: string[]) => void;
}

/** Was Gäste von Lebenden sehen. Gilt nur für diesen einen Link. */
export function Lebendewahl({ lebende, stufe, onStufe, ausgenommen, onAusgenommen }: Props) {
  return (
    <Kasten titel="Was sehen Gäste von Lebenden?">
      <p>Derzeit {lebende.length === 1 ? "gilt 1 Person" : `gelten ${lebende.length} Personen`} als lebend, im Zweifel auch, wer kein Sterbedatum hat.</p>
      <fieldset className="mt-2">
        <legend className="sr-only">Was sehen Gäste von Lebenden?</legend>
        {STUFEN.map(([wert, name, dazu]) => (
          <Label key={wert} className="min-h-11 items-start gap-3 py-2 text-base leading-snug font-normal">
            <input type="radio" name="lebende" className="mt-0.5 size-5 shrink-0 accent-primary" checked={stufe === wert} onChange={() => onStufe(wert)} />
            <span><span className="block font-semibold">{name}</span>{dazu}</span>
          </Label>
        ))}
      </fieldset>
      {stufe !== "name" && (
        <>
          <p className="mt-3 rounded-lg border-2 border-warten-rand bg-warten/50 px-4 py-3">
            Wer Link und Passwort hat, sieht das alles und kann es weitergeben. Abschalten holt nichts zurück, was schon jemand gesehen hat. Frag die Betroffenen
            vorher, bei Kindern die Eltern. Adressen und Telefonnummern von Lebenden zeigt der Link nie, außer sie
            stehen in einer Geschichte.
          </p>
          <h3 className="mt-5 font-serif text-xl font-semibold">Wer möchte das nicht?</h3>
          <p>Von diesen Personen bleibt es bei Name, Foto und Verwandtschaft. Geschichten, die sie nennen, stehen unter „Bitte erst lesen“.</p>
          <PersonenZuordnung personIds={ausgenommen} onPersonIds={onAusgenommen} auswahl={lebende} hinzufuegen="Person ausnehmen" entfernen="nicht mehr ausnehmen" />
        </>
      )}
    </Kasten>
  );
}
