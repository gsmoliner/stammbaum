import { Wahlreihe } from "@/components/Wahlreihe";
import type { Person } from "@/model/typen";
import { elternteilwort, vornamen, type AlleinMitKindern } from "@/model/zusammengehoerig";

export type JaNein = "ja" | "nein" | "unbekannt";
const ANTWORTEN = [["ja", "Ja"], ["nein", "Nein"], ["unbekannt", "Weiß ich nicht"]] as const;

interface Props {
  allein: AlleinMitKindern[];
  partner: Pick<Person, "vorname" | "nachname" | "geschlecht">;
  /** Je Familie eine Antwort. */
  wert: Record<string, JaNein>;
  onWert: (neu: Record<string, JaNein>) => void;
}

/** Waren die Kinder zuerst da, gehört die Frage zum Partner: Sonst stünden sie weiter bei nur einem Elternteil. */
export function AuchElternteil({ allein, partner, wert, onWert }: Props) {
  if (!allein.length) return null;
  const name = partner.vorname.trim() || partner.nachname.trim() || "diese Person";
  return (
    <div className="grid min-w-0 gap-2 border-t pt-3">
      {allein.map(({ familie, kinder }) => (
        <Wahlreihe key={familie.id} frage={`Ist ${name} auch ${elternteilwort(partner.geschlecht)} von ${vornamen(kinder)}?`} wahl={ANTWORTEN} wert={wert[familie.id]} onWert={(neu) => onWert({ ...wert, [familie.id]: neu })} />
      ))}
    </div>
  );
}
