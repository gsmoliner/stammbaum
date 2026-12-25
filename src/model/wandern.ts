import { elternVon, ereignis, familienVon, kinderVon } from "@/model/abfragen";
import { sortierwert } from "@/model/datum";
import type { Person, Stammbaum } from "@/model/typen";

export const nachkommen = (baum: Stammbaum, person: Person): Person[] => familienVon(baum, person).flatMap((f) => kinderVon(baum, f));

export interface Zweigende {
  person: Person;
  generationen: number;
}

// Schützt vor Kreisen in fehlerhaften Daten.
const HOECHSTENS = 60;

/**
 * Anfang oder Ende eines Zweigs: alle, die am weitesten weg sind, dazu, wer am frühesten bzw. am spätesten geboren ist.
 * Die Älteste steht oft nicht in der entferntesten Generation.
 */
export function zweigenden(baum: Stammbaum, start: Person, wohin: "zurueck" | "vor"): Zweigende[] {
  const generation = new Map<Person, number>();
  let reihe = new Set([start]);
  let tiefe = 0;
  while (tiefe < HOECHSTENS) {
    const naechste = new Set([...reihe].flatMap((p) => (wohin === "zurueck" ? elternVon(baum, p) : nachkommen(baum, p))));
    naechste.delete(start);
    if (!naechste.size) break;
    tiefe++;
    // Wer über mehrere Wege vorkommt, zählt mit dem längsten.
    for (const p of naechste) generation.set(p, tiefe);
    reihe = naechste;
  }
  // Ohne Geburtsjahr wird nichts geraten.
  const jahr = (p: Person) => {
    const datum = ereignis(p, "geburt")?.datum;
    if (datum?.von && datum.art !== "freitext") return sortierwert(datum.von);
    return wohin === "zurueck" ? Infinity : -Infinity;
  };
  const vergleiche = (a: Person, b: Person) => {
    const [x, y] = [jahr(a), jahr(b)];
    return x === y ? 0 : (wohin === "zurueck" ? x < y : x > y) ? -1 : 1;
  };
  const alle = [...generation.keys()].sort(vergleiche);
  const [erste] = alle;
  return alle
    .filter((p) => generation.get(p) === tiefe || (p === erste && Number.isFinite(jahr(p))))
    .map((person) => ({ person, generationen: generation.get(person)! }));
}
