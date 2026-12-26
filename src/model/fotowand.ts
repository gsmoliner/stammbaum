import { ereignis, kurzName } from "@/model/abfragen";
import { sortierwert } from "@/model/datum";
import type { Medium, Person, Stammbaum } from "@/model/typen";

export interface Wandfoto {
  medium: Medium;
  /** Wer darauf zu sehen ist, die Ältesten zuerst. */
  personen: Person[];
}

const geboren = (p: Person | undefined) => {
  const von = p && ereignis(p, "geburt")?.datum?.von;
  return von ? sortierwert(von) : Infinity;
};
const reihe = (a: Person | undefined, b: Person | undefined) => {
  const [x, y] = [geboren(a), geboren(b)];
  return x === y ? 0 : x - y;
};

/**
 * Alle Fotos, ohne Dokumente. Die früh Geborenen kommen zuerst: Ein Aufnahmedatum haben nur wenige Fotos. Ohne
 * Geburtsdatum, bei Gästen also die Lebenden, geht es nach dem Namen; Fotos ohne Person stehen am Schluss.
 */
export function fotowand(baum: Stammbaum): Wandfoto[] {
  const auf = new Map<string, Person[]>();
  for (const p of Object.values(baum.personen)) {
    for (const id of new Set(p.medienIds)) auf.set(id, [...(auf.get(id) ?? []), p]);
  }
  const name = ({ personen: [p] }: Wandfoto) => (p ? kurzName(p) : "");
  return Object.values(baum.medien)
    .filter((m) => !m.dokument)
    .map((medium) => ({ medium, personen: (auf.get(medium.id) ?? []).sort(reihe) }))
    .sort((a, b) =>
      Number(!a.personen.length) - Number(!b.personen.length) || reihe(a.personen[0], b.personen[0]) || name(a).localeCompare(name(b), "de"),
    );
}
