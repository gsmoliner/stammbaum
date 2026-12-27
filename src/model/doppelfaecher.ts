import { ereignis, familienVon, kinderVon } from "@/model/abfragen";
import { sortierwert } from "@/model/datum";
import { besonderesKindwort } from "@/model/elternart";
import { berechneFaecher } from "@/model/faecher";
import type { Person, Stammbaum } from "@/model/typen";

/** Ein Feld in einem Fächer; Winkel 0 zeigt nach oben, dann im Uhrzeigersinn. */
export interface Faecherfeld {
  schluessel: string;
  person?: Person;
  generation: number;
  von: number;
  bis: number;
  innen: number;
  aussen: number;
  /** Wie der Name steht: in der Mitte, entlang der Rundung oder nach außen. */
  schrift: "mitte" | "bogen" | "strahl";
  /** Was jemand für die Person weiter innen ist, wenn nicht leiblich verwandt. */
  wort?: string;
}

export interface Doppelbild {
  oben: Faecherfeld[];
  unten: Faecherfeld[];
  radius: { oben: number; unten: number };
}

/** Halbmesser der Person in der Mitte. */
export const MITTE = 98;
/** So weit sind die beiden Hälften auseinandergerückt. */
export const SPALT = 9;
const BOGEN = { ring: 92, breite: 150 };
const STRAHL = { ring: 184, breite: 34 };
const HALB = Math.PI / 2;

const geboren = (p: Person): number => {
  const von = ereignis(p, "geburt")?.datum?.von;
  return von ? sortierwert(von) : Infinity;
};

interface Knoten {
  schluessel: string;
  person?: Person;
  generation: number;
  wort?: string;
  /** Anteil am Halbkreis, 0 ist links. */
  von: number;
  bis: number;
}

/**
 * Doppelfächer: oben die Vorfahren wie im Fächer, unten die Nachkommen. Unten bekommt jeder so viel Platz, wie seine
 * eigenen Nachkommen brauchen, die Ältesten stehen links.
 */
export function berechneDoppelfaecher(baum: Stammbaum, person: Person, generationen: number): Doppelbild {
  const ahnen = berechneFaecher(baum, person, generationen)
    .slice(1)
    .map((s): Knoten => ({ ...s, von: s.platz / 2 ** s.generation, bis: (s.platz + 1) / 2 ** s.generation }));
  // Eine Generation, in der niemand bekannt ist, wäre nur ein leerer Rand.
  const tiefste = Math.max(0, ...ahnen.filter((k) => k.person).map((k) => k.generation));
  const oben = ringe(ahnen.filter((k) => k.generation <= tiefste), (anteil) => -HALB + anteil * Math.PI);

  interface Ast { person: Person; aeste: Ast[] }
  const ast = (p: Person, tiefe: number, weg: Set<string>): Ast => {
    const kinder = tiefe ? familienVon(baum, p).flatMap((f) => kinderVon(baum, f)).filter((k) => !weg.has(k.id)) : [];
    kinder.sort((a, b) => geboren(a) - geboren(b) || 0);
    return { person: p, aeste: kinder.map((k) => ast(k, tiefe - 1, new Set([...weg, k.id]))) };
  };
  const hoehe = (a: Ast): number => (a.aeste.length ? 1 + Math.max(...a.aeste.map(hoehe)) : 0);
  const wurzel = ast(person, generationen, new Set([person.id]));
  const letzte = hoehe(wurzel);
  // Innen ist der Kreis enger: Wer dort steht, braucht für dieselbe Schrift einen größeren Anteil.
  const bedarf = (a: Ast, generation: number): number => Math.max(letzte / generation, a.aeste.reduce((n, k) => n + bedarf(k, generation + 1), 0));
  const nachkommen: Knoten[] = [];
  const verteile = (a: Ast, generation: number, von: number, breite: number, weg: string) => {
    let start = von;
    const alle = a.aeste.reduce((n, k) => n + bedarf(k, generation), 0);
    a.aeste.forEach((kind, i) => {
      const anteil = (breite * bedarf(kind, generation)) / alle;
      const schluessel = `${weg}.${i}`;
      const wort = besonderesKindwort(kind.person, a.person);
      nachkommen.push({ schluessel, person: kind.person, ...(wort && { wort }), generation, von: start, bis: start + anteil });
      verteile(kind, generation + 1, start, anteil, schluessel);
      start += anteil;
    });
  };
  verteile(wurzel, 1, 0, 1, "n");
  // Links beginnt es auch unten, darum gegen den Uhrzeigersinn.
  const unten = ringe(nachkommen, (anteil) => 3 * HALB - anteil * Math.PI);
  return { oben: oben.felder, unten: unten.felder, radius: { oben: oben.radius, unten: unten.radius } };
}

/** Setzt Generation für Generation einen Ring außen an, gerade so weit, dass jeder Name Platz hat. */
function ringe(knoten: Knoten[], winkel: (anteil: number) => number): { felder: Faecherfeld[]; radius: number } {
  const felder: Faecherfeld[] = [];
  let innen = MITTE;
  let davor: Faecherfeld[] = [];
  for (let g = 1; ; g++) {
    const ring = knoten.filter((k) => k.generation === g);
    if (!ring.length) break;
    const schmalstes = Math.min(...ring.map((k) => k.bis - k.von)) * Math.PI;
    const bogen = schmalstes * (innen + BOGEN.ring / 2) >= BOGEN.breite;
    const quer = (k: Knoten, r: number) => (k.bis - k.von) * Math.PI * r >= BOGEN.breite;
    const start = bogen ? innen : Math.max(innen, STRAHL.breite / schmalstes);
    // Statt einer Lücke wird der Ring davor breiter.
    for (const f of davor) f.aussen = start;
    const aussen = start + (bogen ? BOGEN : STRAHL).ring;
    davor = ring.map((k) => {
      const [a, b] = [winkel(k.von), winkel(k.bis)];
      return { schluessel: k.schluessel, person: k.person, ...(k.wort && { wort: k.wort }), generation: g, von: Math.min(a, b), bis: Math.max(a, b), innen: start, aussen, schrift: quer(k, (start + aussen) / 2) ? "bogen" : "strahl" };
    });
    felder.push(...davor);
    innen = aussen;
  }
  return { felder, radius: innen };
}
