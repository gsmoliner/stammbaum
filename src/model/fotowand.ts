import { ereignis, kurzName } from "@/model/abfragen";
import { sortierwert } from "@/model/datum";
import type { Medium, Person, Stammbaum } from "@/model/typen";

export interface Wandfoto {
  medium: Medium;
  /** Wer darauf zu sehen ist, die Ältesten zuerst. */
  personen: Person[];
  /** Nur ohne Personen: Name des Hofs, zu dem das Foto gehört. */
  hof?: string;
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
 * Geburtsdatum, bei Gästen also die Lebenden, geht es nach dem Namen. Dann kommen Fotos von Höfen, am Schluss die ohne Zuordnung.
 */
export function fotowand(baum: Stammbaum): Wandfoto[] {
  const auf = new Map<string, Person[]>();
  for (const p of Object.values(baum.personen)) {
    for (const id of new Set(p.medienIds)) auf.set(id, [...(auf.get(id) ?? []), p]);
  }
  const hoefe = new Map(Object.values(baum.hoefe ?? {}).flatMap((h) => h.medienIds.map((id) => [id, h.name] as const)));
  const name = ({ personen: [p], hof }: Wandfoto) => (p ? kurzName(p) : (hof ?? ""));
  const rang = ({ personen, hof }: Wandfoto) => (personen.length ? 0 : hof ? 1 : 2);
  return Object.values(baum.medien)
    .filter((m) => !m.dokument)
    .map((medium): Wandfoto => {
      const personen = (auf.get(medium.id) ?? []).sort(reihe);
      const hof = personen.length ? undefined : hoefe.get(medium.id);
      return { medium, personen, ...(hof && { hof }) };
    })
    .sort((a, b) =>
      rang(a) - rang(b) || reihe(a.personen[0], b.personen[0]) || name(a).localeCompare(name(b), "de"),
    );
}
