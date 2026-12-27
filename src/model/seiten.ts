import { alleElternVon, elternVon, nachkommenIds, vorfahrenIds } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";

export type Elternseite = "vater" | "mutter" | "beide";

/** Ohne bekanntes Geschlecht kommt es auf die Reihenfolge an. */
export function vaterUndMutter(baum: Stammbaum, person: Person): { vater?: Person; mutter?: Person } {
  const eltern = elternVon(baum, person);
  const mutter = eltern.find((e) => e.geschlecht === "w") ?? eltern[1];
  return { vater: eltern.find((e) => e !== mutter), mutter };
}

/**
 * Wer mit einer Person über den Vater und wer über die Mutter verwandt ist: Vorfahren und alle, die von ihnen
 * abstammen. „beide“ sind Geschwister und, wenn die Eltern selbst verwandt sind, deren gemeinsame Verwandte. Die Person
 * selbst, ihre Nachkommen und Angeheiratete fehlen.
 */
export function elternseiten(baum: Stammbaum, personId: string): Map<string, Elternseite> {
  const person = baum.personen[personId];
  if (!person) return new Map();
  const { vater, mutter } = vaterUndMutter(baum, person);
  const seite = (elternteil?: Person) => {
    if (!elternteil) return { ahnen: new Set<string>(), alle: new Set<string>() };
    const ahnen = [elternteil.id, ...vorfahrenIds(baum, elternteil.id)];
    // Nachkommen nur der ältesten Ahnen: Darin stecken die aller jüngeren.
    const aelteste = ahnen.filter((id) => !baum.personen[id] || !alleElternVon(baum, baum.personen[id]).length);
    return { ahnen: new Set(ahnen), alle: new Set([...ahnen, ...aelteste.flatMap((id) => [...nachkommenIds(baum, id)])]) };
  };
  const [vaters, muetters] = [seite(vater), seite(mutter)];
  const eigene = nachkommenIds(baum, personId).add(personId);
  const seiten = new Map<string, Elternseite>();
  for (const id of new Set([...vaters.alle, ...muetters.alle])) {
    if (eigene.has(id)) continue;
    // Vater, Mutter und Ahnen stehen auf der Seite, über die sie Ahnen sind, auch wenn die Eltern entfernt verwandt sind.
    const nach = vaters.ahnen.has(id) || muetters.ahnen.has(id) ? "ahnen" : "alle";
    const [v, m] = [vaters[nach].has(id), muetters[nach].has(id)];
    seiten.set(id, v && m ? "beide" : v ? "vater" : "mutter");
  }
  return seiten;
}
