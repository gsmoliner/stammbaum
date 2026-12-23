import { elternVon, familienVon, kinderVon, partnerIn } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";

export type Buchumfang = "person" | "vorfahren" | "nachkommen";

export interface Buchkapitel {
  titel: string;
  personen: Person[];
}

const VORFAHREN = ["", "Eltern", "Großeltern", "Urgroßeltern", "Ururgroßeltern"];
const NACHKOMMEN = ["", "Kinder", "Enkel", "Urenkel", "Ururenkel"];

/**
 * Kapitel des Familienbuchs, je Generation eines. Bei den Nachkommen stehen die Partner gleich hinter der Person.
 * Wer mehrfach vorkommt (Heirat unter Verwandten), steht nur beim ersten Mal.
 */
export function buchkapitel(baum: Stammbaum, start: Person, umfang: Buchumfang, generationen = Infinity): Buchkapitel[] {
  const drin = new Set<string>();
  const neu = (personen: Person[]) => personen.filter((p) => !drin.has(p.id) && drin.add(p.id));
  const mitPartnern = (p: Person) => [p, ...familienVon(baum, p).flatMap((f) => partnerIn(baum, f, p) ?? [])];
  const nachkommen = umfang === "nachkommen";

  let linie = [start];
  const kapitel = [{ titel: "", personen: neu(nachkommen ? mitPartnern(start) : linie) }];
  if (umfang === "person") return kapitel;
  const gesehen = new Set([start.id]);
  for (let g = 1; g <= generationen; g++) {
    linie = linie
      .flatMap((p) => (nachkommen ? familienVon(baum, p).flatMap((f) => kinderVon(baum, f)) : elternVon(baum, p)))
      .filter((p) => !gesehen.has(p.id) && gesehen.add(p.id));
    if (!linie.length) break;
    const titel = (nachkommen ? NACHKOMMEN : VORFAHREN)[g] ?? `${nachkommen ? "Nachkommen" : "Vorfahren"} in ${g}. Generation`;
    const personen = neu(nachkommen ? linie.flatMap(mitPartnern) : linie);
    if (personen.length) kapitel.push({ titel, personen });
  }
  return kapitel;
}
