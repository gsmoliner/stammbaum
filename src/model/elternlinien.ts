import { alleElternVon, partnerIds } from "@/model/abfragen";
import { linientext } from "@/model/elternart";
import { aufsBild, istLiegend, type Richtung } from "@/model/richtung";
import type { Familie, Person, Stammbaum } from "@/model/typen";

/** Steht an der Linie zu nicht leiblichen Eltern. */
export interface Schild {
  x: number;
  y: number;
  text: string;
}

/** -1 und 1: Zum Kind führen zwei Linien nebeneinander, von jedem Elternpaar eine. */
export type Ende = -1 | 0 | 1;

/** So weit neben der Mitte des Kästchens enden die beiden Linien. */
export const endeVersatz = (richtung: Richtung) => (istLiegend(richtung) ? 32 : 56);

const SCHILDHOEHE = 26;
/** Geschätzt; genau weiß es erst der Browser, und es muss nur ungefähr über der Linie stehen. */
export const schildbreite = (text: string) => text.length * 10 + 20;

/** Für die Linie von den Eltern zum Kind: gestrichelt mit Schild, wenn sie nicht leiblich sind. `kind`: Mitte seines Kästchens. */
export function kennzeichne(richtung: Richtung, kasten: { breite: number; hoehe: number }, kind: [quer: number, tief: number], ende: Ende, person: Person, eltern: Person[]): { gestrichelt?: true; schild?: Schild } {
  const text = linientext(person, eltern);
  if (!text) return {};
  const [quer, tief] = kind;
  const breite = schildbreite(text);
  // Liegend ist zwischen den Kästchen kein Platz für Schrift, dort sitzt das Schild auf dem Rand über oder unter dem Namen.
  const stelle = istLiegend(richtung)
    ? aufsBild(richtung, [quer + (ende || -1) * (kasten.hoehe / 2), tief - kasten.breite / 2 + breite / 2])
    : aufsBild(richtung, [quer + ende * Math.max(endeVersatz(richtung), breite / 2 + 22), tief - kasten.hoehe / 2 - SCHILDHOEHE / 2 - 1]);
  return { gestrichelt: true, schild: { ...stelle, text } };
}

/** Die Elternpaare einer Person, das für den Baum zuerst. */
export const elternpaare = (baum: Stammbaum, p: Person): Familie[] => [p.elternFamilieId, p.weitereElternFamilieId].flatMap((id) => (id && baum.familien[id]) || []);

/** Mit dem zweiten Elternpaar daneben; ein gemeinsamer Elternteil steht in der Mitte, neben jedem seiner Partner. */
export function reiheEltern(baum: Stammbaum, p: Person, erste: string[]): string[] {
  const weitere = alleElternVon(baum, p).map((e) => e.id).filter((id) => !erste.includes(id));
  if (!weitere.length) return erste;
  const zweitesPaar = partnerIds(baum.familien[p.weitereElternFamilieId!]!);
  return erste.length > 1 && zweitesPaar.includes(erste[0]!) ? [...weitere, ...erste] : [...erste, ...weitere];
}
