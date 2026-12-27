import { alleElternVon, alleKinderVon, familienVon, geschwisterVon, partnerIn } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";

const LAENGE = 340;
const WENIGE = 3;

/** Personen mit Foto oder Geschichte, die nächsten Verwandten zuerst; die Startperson ist immer dabei. Gibt es kaum welche, alle. */
export function diashow(baum: Stammbaum, start: Person, hatBild: (p: Person) => boolean): Person[] {
  const gesehen = new Set([start.id]);
  const reihe = [start];
  for (let i = 0; i < reihe.length; i++) {
    const p = reihe[i]!;
    const familien = familienVon(baum, p);
    const naechste = [
      ...familien.flatMap((f) => partnerIn(baum, f, p) ?? []),
      ...familien.flatMap((f) => alleKinderVon(baum, f)),
      ...alleElternVon(baum, p),
      ...geschwisterVon(baum, p).map((g) => g.person),
    ];
    for (const n of naechste) if (!gesehen.has(n.id)) reihe.push((gesehen.add(n.id), n));
  }
  const mitInhalt = reihe.filter((p) => p === start || p.notiz || hatBild(p));
  // Im Familien-Link sind Geschichten oft nicht freigegeben; eine Folie allein wäre keine Diashow.
  return mitInhalt.length >= WENIGE ? mitInhalt : reihe;
}

/** Anfang der Geschichte, möglichst am Satzende abgeschnitten. */
export function anriss(text: string, laenge = LAENGE): string {
  const glatt = text.replace(/\s+/g, " ").trim();
  if (glatt.length <= laenge) return glatt;
  const stueck = glatt.slice(0, laenge);
  // Ein Punkt nach einer Zahl oder Abkürzung („4. Mai“, „geb. Muster“) ist kein Satzende.
  const satz = Math.max(...[...stueck.matchAll(/\p{L}{4,}[.!?] (?=\p{Lu})/gu)].map((t) => t.index + t[0].length - 1), 0);
  return satz > laenge / 2 ? stueck.slice(0, satz) : `${stueck.slice(0, stueck.lastIndexOf(" "))} …`;
}
