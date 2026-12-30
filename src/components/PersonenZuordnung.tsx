import { UserPlus, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { PersonenSuche } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { kurzName } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface Props {
  personIds: string[];
  onPersonIds: (ids: string[]) => void;
  /** Vorgelesener Text zum Entfernen, etwa „ist nicht zu sehen“. */
  entfernen: string;
  /** Wen man hinzufügen kann; sonst alle. */
  auswahl?: Person[];
  hinzufuegen?: string;
  zusatz?: (person: Person) => ReactNode;
}

/** Zu welchen Personen ein Foto oder Dokument gehört. */
export function PersonenZuordnung({ personIds, onPersonIds, entfernen, auswahl, hinzufuegen = "Weitere Person", zusatz }: Props) {
  const { baum } = useStand();
  const [suche, setzeSuche] = useState(false);
  return (
    <>
      <ul className="mt-1 divide-y">
        {personIds.flatMap((id) => baum.personen[id] ?? []).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-1 py-1.5">
            <span className="min-w-[min(10rem,100%)] flex-1">{kurzName(p)}</span>
            {zusatz?.(p)}
            <Button type="button" variant="ghost" size="icon" aria-label={`${kurzName(p)} ${entfernen}`} onClick={() => onPersonIds(personIds.filter((x) => x !== p.id))}><X /></Button>
          </li>
        ))}
      </ul>
      {suche ? (
        <PersonenSuche
          autoFocus
          neu={!auswahl}
          grund={(p) => (personIds.includes(p.id) ? "Ist schon dabei" : "Lässt sich hier nicht wählen")}
          auswahl={(auswahl ?? Object.values(baum.personen)).filter((p) => !personIds.includes(p.id))}
          onWahl={(p) => {
            onPersonIds([...personIds, p.id]);
            setzeSuche(false);
          }}
        />
      ) : (
        <Button type="button" variant="outline" className="mt-2 border-dashed border-input bg-card" onClick={() => setzeSuche(true)}>
          <UserPlus aria-hidden="true" />
          {hinzufuegen}
        </Button>
      )}
    </>
  );
}
