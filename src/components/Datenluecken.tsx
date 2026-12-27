import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBeitraege } from "@/lib/beitraege";
import { ereignis, istVerstorben } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Fehlende Lebensdaten für Gäste zum Eintragen. Von Lebenden fehlen sie im Link oft mit Absicht, dort steht nichts. */
export function Datenluecken({ person }: { person: Person }) {
  const { mitbauen } = useStand();
  const beitraege = useBeitraege();
  const fuelle = mitbauen?.fuelle;
  if (!fuelle || person.lebt) return null;
  const felder = beitraege.filter((b) => b.personId === person.id).flatMap((b) => Object.keys(b.angaben.felder));
  const fehlt = [
    ...(!ereignis(person, "geburt")?.datum && !felder.includes("geburtsdatum") ? [["geburt", "Geburtsdatum"] as const] : []),
    ...(istVerstorben(person) && !ereignis(person, "tod")?.datum && !felder.includes("sterbedatum") ? [["tod", "Sterbedatum"] as const] : []),
  ];
  if (!fehlt.length) return null;
  return (
    <div className="flex flex-wrap gap-2 *:flex-1">
      {fehlt.map(([art, text]) => (
        <Button key={art} variant="outline" className="border-dashed border-input bg-card" onClick={() => fuelle({ person, art })}><Plus aria-hidden="true" />{text}</Button>
      ))}
    </div>
  );
}
