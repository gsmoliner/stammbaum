import { ereignis, familienVon, kinderVon, lebtVielleicht } from "@/model/abfragen";
import { fasseZusammen, ortsschluessel, type Kartenort, type Ortseintrag } from "@/model/orte";
import type { Datum, EreignisArt, Person, Stammbaum } from "@/model/typen";

/** Was über den Aufenthalt einer Person bekannt ist. */
export interface Lebenslauf {
  person: Person;
  /** Erstes und letztes Jahr, in dem sie sicher gelebt hat. */
  von: number;
  bis: number;
  /** Orte mit Jahr, der Reihe nach; jeder gilt, bis der nächste bekannt ist. */
  orte: { ab: number; angabe: string; art: EreignisArt }[];
}

/** Ein Jahr, in dem das Ereignis sicher schon oder sicher noch nicht vorbei war; ohne solches `undefined`. */
function jahr(datum: Datum | undefined, seite: "spaetestens" | "fruehestens"): number | undefined {
  if (!datum?.von) return undefined;
  switch (datum.art) {
    case "genau":
    case "um":
      return datum.von.j;
    case "zwischen":
      return seite === "spaetestens" ? (datum.bis ?? datum.von).j : datum.von.j;
    case "vor":
      return seite === "spaetestens" ? datum.von.j : undefined;
    case "nach":
      return seite === "fruehestens" ? datum.von.j : undefined;
    default:
      return undefined;
  }
}

/**
 * Wer wann sicher gelebt hat und wo. Nichts wird geschätzt: Fehlt ein Datum, zählt nur der Zeitraum zwischen den
 * bekannten Ereignissen, und ein Ort ohne Jahr zählt nicht. Wer keine einzige Jahreszahl hat, kommt nicht vor.
 */
export function lebenslaeufe(baum: Stammbaum, dieses = new Date().getFullYear()): Lebenslauf[] {
  return Object.values(baum.personen).flatMap((person) => {
    const geburt = ereignis(person, "geburt");
    const tod = ereignis(person, "tod");
    const belege: number[] = [];
    const merke = (datum: Datum | undefined) => {
      for (const seite of ["spaetestens", "fruehestens"] as const) {
        const j = jahr(datum, seite);
        // „vor“ und „nach“ sagen nur etwas über Geburt und Tod.
        if (j !== undefined && datum!.art !== "vor" && datum!.art !== "nach") belege.push(j);
      }
    };
    for (const e of person.ereignisse) if (e.art !== "geburt" && e.art !== "tod" && e.art !== "begraebnis" && e.art !== "sonstiges") merke(e.datum);
    for (const f of familienVon(baum, person)) {
      f.ereignisse.forEach((e) => merke(e.datum));
      // Ein Vater kann bei der Geburt schon gestorben sein, eine Mutter nicht.
      if (person.geschlecht === "w") kinderVon(baum, f).forEach((k) => merke(ereignis(k, "geburt")?.datum));
    }
    const geboren = jahr(geburt?.datum, "spaetestens");
    const gestorben = jahr(tod?.datum, "fruehestens");
    const von = geboren ?? (belege.length ? Math.min(...belege) : gestorben);
    if (von === undefined) return [];
    const bis = gestorben ?? (!tod && geboren !== undefined && lebtVielleicht(person) ? dieses : Math.max(von, ...belege));
    const heiraten = familienVon(baum, person).flatMap((f) => f.ereignisse.filter((e) => e.art === "heirat"));
    const orte = [...person.ereignisse, ...heiraten]
      .flatMap(({ art, datum, ort }) => {
        const ab = jahr(datum, art === "wohnort" ? "fruehestens" : "spaetestens");
        return ort && ab !== undefined && ["geburt", "taufe", "heirat", "wohnort", "tod"].includes(art) ? [{ ab, angabe: ort, art }] : [];
      })
      // Im selben Jahr zählt, was später im Leben kommt.
      .sort((a, b) => a.ab - b.ab || RANG[a.art]! - RANG[b.art]!);
    return [{ person, von, bis: Math.max(von, bis), orte }];
  });
}

const RANG: Partial<Record<EreignisArt, number>> = { taufe: 0, geburt: 1, heirat: 2, wohnort: 3, tod: 4 };

export interface Jahresbild {
  orte: Kartenort[];
  /** Lebte in dem Jahr, aber ohne bekannten Ort bis dahin. */
  ohneOrt: Person[];
  anzahl: number;
}

/** Wer in diesem Jahr gelebt hat, beim letzten bis dahin bekannten Ort. */
export function jahresbild(baum: Stammbaum, laeufe: Lebenslauf[], j: number): Jahresbild {
  const eintraege: { angabe: string; eintrag: Ortseintrag }[] = [];
  const ohneOrt: Person[] = [];
  let anzahl = 0;
  for (const { person, von, bis, orte } of laeufe) {
    if (j < von || j > bis) continue;
    anzahl++;
    const ort = orte.findLast((o) => o.ab <= j);
    if (ort && ortsschluessel(ort.angabe)) eintraege.push({ angabe: ort.angabe, eintrag: { art: ort.art, personen: [person], jahr: ort.ab } });
    else ohneOrt.push(person);
  }
  return { orte: fasseZusammen(baum, eintraege), ohneOrt, anzahl };
}

/** Erstes und letztes Jahr, zu dem es etwas zu zeigen gibt. */
export const zeitraum = (laeufe: Lebenslauf[]): [number, number] | undefined =>
  laeufe.length ? [Math.min(...laeufe.map((l) => l.von)), Math.max(...laeufe.map((l) => l.bis))] : undefined;
