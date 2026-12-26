import { eintragstext, istRund, jahrestext, jahresuebersicht, type Kalenderblatt, type Kalendertag, type Monatsliste } from "@/model/geburtstage";

/** Satzmaße für den gedruckten Kalender auf A4 quer. Alles geschätzt und eher vorsichtig, weil Kalenderdruck.tsx nicht nachmisst. */
const MM_JE_PUNKT = 25.4 / 72;
export const ZEILE = 1.15;

/** So hoch wird ein Text, wenn er in `breite` mm umbricht; fette Schrift läuft breiter. */
function texthoehe(text: string, punkt: number, breite: number, fett = false): number {
  const zeichen = Math.floor(breite / (punkt * MM_JE_PUNKT * (fett ? 0.55 : 0.52)));
  return Math.ceil(text.length / zeichen) * punkt * MM_JE_PUNKT * ZEILE;
}

/** Größte Schrift in Punkt, bei der ein Monatsblatt samt vollster Woche auf eine Seite passt. */
export function monatsschrift({ wochen }: Kalenderblatt, jahr: number): number {
  const groessen = [10, 9, 8, 7, 6, 5];
  const hoch = (tage: Kalendertag[], punkt: number) =>
    7 + tage.reduce((summe, t) => summe + texthoehe(eintragstext(t, jahr), punkt, 36) + 0.6 * punkt * MM_JE_PUNKT * ZEILE, 0);
  const passt = (punkt: number) => wochen.reduce((summe, woche) => summe + Math.max(...woche.map((tag) => hoch(tag?.tage ?? [], punkt))), 0) <= 162;
  return groessen.find(passt) ?? groessen.at(-1)!;
}

export interface Jahresblatt {
  monate: Monatsliste[];
  spalten: number;
  /** Schriftgröße in Punkt. */
  punkt: number;
}

/** Kleiner liest es an der Wand niemand; dann lieber ein zweites Blatt. */
const LESBAR = [11, 10, 9, 8];
/** Breite und Höhe für die Monate, Abstand zwischen ihnen, alles in mm. */
export const SATZ = { breite: 277, hoehe: 176, abstand: 4, kopf: 7, rand: 2, tag: 7 };

/** Monate je Blatt und Spalten, das Knappste zuerst. Zwei Blätter reichen auch bei vielen; mehr nur, damit nie etwas abgeschnitten wird. */
const AUFTEILUNGEN: [monate: number, spalten: number][] = [[12, 4], [6, 3], [4, 4], [3, 3], [2, 2]];

/** Alle Monate auf einem Blatt, wenn sie lesbar Platz haben, sonst auf möglichst wenigen. */
export function jahresblaetter(tage: Kalendertag[], jahr: number): Jahresblatt[] {
  const alle = jahresuebersicht(tage, jahr);
  const passt = (monate: Monatsliste[], spalten: number, punkt: number) => {
    const breite = (SATZ.breite - (spalten - 1) * SATZ.abstand) / spalten - 2 * SATZ.rand - SATZ.tag - 1;
    const hoch = ({ eintraege }: Monatsliste) =>
      SATZ.kopf + 2 * SATZ.rand + eintraege.reduce((summe, { tag }) => summe + texthoehe(jahrestext(tag, jahr), punkt, breite, istRund(tag, jahr)) + 0.5, 0);
    const reihen = Array.from({ length: monate.length / spalten }, (_, r) => Math.max(...monate.slice(r * spalten, (r + 1) * spalten).map(hoch)));
    return reihen.reduce((summe, reihe) => summe + reihe, (reihen.length - 1) * SATZ.abstand) <= SATZ.hoehe;
  };
  const teile = (je: number) => Array.from({ length: 12 / je }, (_, i) => alle.slice(i * je, (i + 1) * je));
  for (const [je, spalten] of AUFTEILUNGEN) {
    // Die Blätter hängen nebeneinander, daher überall dieselbe Schrift.
    const punkt = LESBAR.find((p) => teile(je).every((monate) => passt(monate, spalten, p)));
    if (punkt) return teile(je).map((monate) => ({ monate, spalten, punkt }));
  }
  return teile(2).map((monate) => ({ monate, spalten: 2, punkt: 5 }));
}
