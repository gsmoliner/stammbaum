import { ereignis, istVerstorben, lebtVielleicht } from "@/model/abfragen";
import { neueId } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import type { Ereignis, Person } from "@/model/typen";

export type Lebensart = "geburt" | "tod" | "begraebnis";

/** Geburt oder Tod, wie es im Fenster steht. */
export interface Lebensdatum {
  datum: string;
  ort: string;
  /** Bei der Geburt ohne Bedeutung. */
  verstorben: boolean;
}

export function liesLebensdatum(person: Person, art: Lebensart): Lebensdatum {
  const e = ereignis(person, art);
  return { datum: e?.datum?.text ?? "", ort: e?.ort ?? "", verstorben: istVerstorben(person) };
}

const ohneTod = (person: Person): Person => ({ ...person, ereignisse: person.ereignisse.filter((e) => e.art !== "tod") });

/** „Lebt“ steht nur zur Wahl, wenn weder ein Begräbnis noch das Geburtsjahr es ausschließt. */
export const kannLeben = (person: Person): boolean => lebtVielleicht(ohneTod(person));

/** Ob mit „Lebt“ mehr verschwindet als die bloße Angabe „verstorben“; danach wird vorher gefragt. */
export const verliertAngaben = (person: Person): boolean => person.ereignisse.some((e) => e.art === "tod" && Object.keys(e).length > 2);

/** Weiß man vom Tod nur das Begräbnis, steht es im Lebensweg und gehört mit ins Fenster. */
export const nurBegraebnis = (person: Person): boolean => {
  const tod = ereignis(person, "tod");
  return !tod?.datum && !tod?.ort && !!ereignis(person, "begraebnis");
};

/**
 * Die Person mit den neuen Angaben; ändert sich nichts, ist es dieselbe. Übernommen wird nur, was sich gegenüber `anfang`
 * geändert hat: Anderes kann inzwischen auf einem anderen Gerät eingetragen worden sein.
 */
export function mitLebensdatum(person: Person, art: Lebensart, anfang: Lebensdatum, neu: Lebensdatum): Person {
  if (art === "tod" && !neu.verstorben) return anfang.verstorben && ereignis(person, "tod") ? ohneTod(person) : person;
  const neuesDatum = neu.datum.trim() !== anfang.datum.trim();
  const neuerOrt = neu.ort.trim() !== anfang.ort.trim();
  const vorher = ereignis(person, art);
  const nurVerstorben = art === "tod" && !anfang.verstorben && !vorher;
  if (!neuesDatum && !neuerOrt && !nurVerstorben) return person;

  const e: Ereignis = { ...(vorher ?? { id: neueId("e"), art }) };
  if (neuesDatum) {
    delete e.datum;
    const datum = leseDatum(neu.datum);
    if (datum) e.datum = datum;
  }
  if (neuerOrt) {
    delete e.ort;
    if (neu.ort.trim()) e.ort = neu.ort.trim();
  }
  if (art === "begraebnis" && Object.keys(e).length === 2) {
    // Das Begräbnis kann das Einzige sein, woran die App erkennt, dass jemand verstorben ist.
    const ereignisse = ereignis(person, "tod") ? person.ereignisse.filter((x) => x !== vorher) : person.ereignisse.map((x) => (x === vorher ? { ...e, art: "tod" as const } : x));
    return { ...person, ereignisse };
  }
  // Eine Geburt ohne jede Angabe sagt nichts; „Tod“ ohne Angaben heißt „verstorben, Näheres unbekannt“ und bleibt.
  if (art === "geburt" && Object.keys(e).length === 2) return { ...person, ereignisse: person.ereignisse.filter((x) => x !== vorher) };
  return { ...person, ereignisse: vorher ? person.ereignisse.map((x) => (x === vorher ? e : x)) : [...person.ereignisse, e] };
}
