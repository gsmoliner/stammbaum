import { elternVon, nachkommenIds, vorfahrenIds } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";

export type Elternseite = "vater" | "mutter";

/** Ohne bekanntes Geschlecht kommt es auf die Reihenfolge an. */
export function vaterUndMutter(baum: Stammbaum, person: Person): { vater?: Person; mutter?: Person } {
  const eltern = elternVon(baum, person);
  const mutter = eltern.find((e) => e.geschlecht === "w") ?? eltern[1];
  return { vater: eltern.find((e) => e !== mutter), mutter };
}

/**
 * Wer mit einer Person über den Vater und wer über die Mutter verwandt ist: Vorfahren und alle, die von ihnen
 * abstammen. Wer über beide verwandt ist (Geschwister, Nachkommen, gemeinsame Ahnen), fehlt, ebenso Angeheiratete.
 */
export function elternseiten(baum: Stammbaum, personId: string): Map<string, Elternseite> {
  const person = baum.personen[personId];
  if (!person) return new Map();
  const { vater, mutter } = vaterUndMutter(baum, person);
  const seite = (elternteil?: Person) => {
    if (!elternteil) return new Set<string>();
    const ahnen = [elternteil.id, ...vorfahrenIds(baum, elternteil.id)];
    // Nachkommen nur der ältesten Ahnen: Darin stecken die aller jüngeren.
    const aelteste = ahnen.filter((id) => !baum.personen[id]?.elternFamilieId || !elternVon(baum, baum.personen[id]).length);
    return new Set([...ahnen, ...aelteste.flatMap((id) => [...nachkommenIds(baum, id)])]);
  };
  const [vaters, muetters] = [seite(vater), seite(mutter)];
  const eigene = nachkommenIds(baum, personId).add(personId);
  const seiten = new Map<string, Elternseite>();
  for (const id of vaters) if (!muetters.has(id) && !eigene.has(id)) seiten.set(id, "vater");
  for (const id of muetters) if (!vaters.has(id) && !eigene.has(id)) seiten.set(id, "mutter");
  return seiten;
}
