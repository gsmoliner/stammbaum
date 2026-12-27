import { kurzName } from "@/model/abfragen";
import { alsJahr, xVon, type Lebensbild, type Lebenslinie } from "@/model/lebenslinien";
import type { Tag } from "@/model/typen";

export interface Weltereignis {
  name: string;
  von: Tag;
  /** Nur bei allem, was Jahre dauerte. */
  bis?: Tag;
  wann: string;
  text: string;
}

/** Wenige, die in Kärnten jeder gespürt oder miterlebt hat. Quellen: docs/entscheidungen.md. */
export const WELTGESCHICHTE: Weltereignis[] = [
  { name: "Schulpflicht", von: { j: 1774, m: 12, t: 6 }, wann: "6. Dezember 1774", text: "Maria Theresia führt die Schulpflicht ein." },
  { name: "Unter Napoleon", von: { j: 1809, m: 10, t: 14 }, bis: { j: 1813, m: 12, t: 31 }, wann: "1809 bis 1813/14", text: "Oberkärnten mit Villach gehört zu Frankreich." },
  { name: "Bauern werden frei", von: { j: 1848, m: 9, t: 7 }, wann: "7. September 1848", text: "Die Untertänigkeit unter den Grundherren ist zu Ende." },
  { name: "Bahn Villach–Tarvis", von: { j: 1873, m: 11, t: 25 }, wann: "25. November 1873", text: "Der erste Zug fährt von Villach nach Tarvis." },
  { name: "Erster Weltkrieg", von: { j: 1914, m: 7, t: 28 }, bis: { j: 1918, m: 11, t: 11 }, wann: "1914 bis 1918", text: "Erster Weltkrieg; danach gibt es keinen Kaiser mehr." },
  { name: "Volksabstimmung", von: { j: 1920, m: 10, t: 10 }, wann: "10. Oktober 1920", text: "Südkärnten stimmt für Österreich." },
  { name: "Anschluss", von: { j: 1938, m: 3, t: 12 }, wann: "12. März 1938", text: "Deutsche Truppen marschieren in Österreich ein." },
  { name: "Zweiter Weltkrieg", von: { j: 1939, m: 9, t: 1 }, bis: { j: 1945, m: 5, t: 8 }, wann: "1939 bis 1945", text: "Zweiter Weltkrieg." },
  { name: "Staatsvertrag", von: { j: 1955, m: 5, t: 15 }, wann: "15. Mai 1955", text: "Österreich ist frei." },
  { name: "Mondlandung", von: { j: 1969, m: 7, t: 21 }, wann: "21. Juli 1969", text: "Die ersten Menschen stehen auf dem Mond." },
  { name: "Beitritt zur EU", von: { j: 1995, m: 1, t: 1 }, wann: "1. Jänner 1995", text: "Österreich gehört zur Europäischen Union." },
];

const ereignisseIn = ({ jahre }: Lebensbild) => WELTGESCHICHTE.filter((e) => alsJahr(e.von) >= jahre.von && alsJahr(e.von) <= jahre.bis);

/** Höhe einer Reihe von Beschriftungen. */
export const REIHE = 30;
export const breiteVon = (e: Weltereignis) => e.name.length * 8.1 + 22;

/** Jede Beschriftung in die unterste Reihe, in der noch Platz ist. */
export function reihen(bild: Lebensbild): { e: Weltereignis; x: number; reihe: number }[] {
  const ende: number[] = [];
  return ereignisseIn(bild).map((e) => {
    const x = xVon(bild, alsJahr(e.von));
    const frei = ende.findIndex((bis) => bis + 8 < x);
    const reihe = frei < 0 ? ende.length : frei;
    ende[reihe] = x + breiteVon(e);
    return { e, x, reihe };
  });
}

/** So viel Platz brauchen die Beschriftungen über dem Bild. */
export function kopfhoehe(bild: Lebensbild): number {
  const anzahl = Math.max(0, ...reihen(bild).map((r) => r.reihe + 1));
  return anzahl && anzahl * REIHE + 6;
}

/** Wer damals nachweislich gelebt hat und wie alt; `ungefaehr`, wenn die Geburt nicht genau bekannt ist. */
export function damals(bild: Lebensbild, e: Weltereignis): { linie: Lebenslinie; alter: number; ungefaehr: boolean }[] {
  const wann = alsJahr(e.von);
  return bild.linien.filter((l) => l.von <= wann && wann <= l.bis).map((linie) => ({ linie, alter: Math.floor(wann - linie.von + 0.001), ungefaehr: linie.vonOffen }));
}

/** Was geschah und wer von den Personen im Bild es erlebt hat. */
export function weltsatz(bild: Lebensbild, e: Weltereignis): string {
  const da = damals(bild, e).sort((a, b) => a.alter - b.alter);
  const [jung, alt] = [da[0], da.at(-1)];
  const wer = (d: (typeof da)[number]) => `${kurzName(d.linie.person)} (${d.ungefaehr ? "ca. " : ""}${d.alter})`;
  const erlebt = !jung || !alt ? "Im Bild ist niemand, der damals sicher gelebt hat."
    : da.length === 1 ? `Von den Personen im Bild lebte damals ${wer(jung)}.`
    : `${da.length} im Bild lebten damals, am jüngsten war ${wer(jung)}, am ältesten ${wer(alt)}.`;
  return `${e.wann}: ${e.text} ${erlebt}`;
}
