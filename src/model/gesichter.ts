import { ereignis, geschwisterVon } from "@/model/abfragen";
import { sortierwert } from "@/model/datum";
import { vaterUndMutter } from "@/model/seiten";
import type { Person, Stammbaum } from "@/model/typen";

/** Beide Eltern, nur die Väter oder nur die Mütter. */
export type Linie = "beide" | "vater" | "mutter";

export interface Gesichtergruppe {
  person: Person;
  /** Vollständig verwandt und mit Foto, die Ältesten zuerst. */
  geschwister: Person[];
}

/** Mehr als vier Vorfahren nebeneinander sind keine Reihe mehr, in der man Gesichter vergleicht. */
const HOECHSTENS = 4;

const geboren = (p: Person) => {
  const von = ereignis(p, "geburt")?.datum?.von;
  return von ? sortierwert(von) : Infinity;
};

/**
 * Je Generation eine Reihe, die Person selbst zuerst. Endet eine Generation nach dem ältesten Foto: Weiter zurück wäre es
 * nur eine Liste von Namen.
 */
export function berechneGesichter(baum: Stammbaum, start: Person, linie: Linie, hatFoto: (p: Person) => boolean): Gesichtergruppe[][] {
  const reihen: Gesichtergruppe[][] = [];
  const gesehen = new Set<string>();
  let da = [start];
  while (da.length && da.length <= (linie === "beide" ? HOECHSTENS : 1)) {
    reihen.push(da.map((person) => {
      const geschwister = geschwisterVon(baum, person).filter((g) => !g.art).map((g) => g.person).filter(hatFoto);
      return { person, geschwister: geschwister.sort((a, b) => geboren(a) - geboren(b) || 0) };
    }));
    for (const p of da) gesehen.add(p.id);
    da = da.flatMap((p) => {
      const { vater, mutter } = vaterUndMutter(baum, p);
      return linie === "beide" ? [vater, mutter] : linie === "vater" ? [vater] : [mutter];
    }).filter((p): p is Person => !!p && !gesehen.has(p.id));
  }
  const letzte = reihen.findLastIndex((r) => r.some((g) => hatFoto(g.person) || g.geschwister.length));
  return reihen.slice(0, letzte + 2);
}

/** Lage eines Gesichts, gemessen in Bildpunkten des Fotos. */
export interface Gesicht {
  /** Mitte des Gesichts. */
  x: number;
  /** Höhe der Augen. */
  y: number;
  /** Von den Augen bis zum Kinn. */
  kinn: number;
}

export interface Fotogesichter {
  breite: number;
  hoehe: number;
  /** Das größte zuerst. */
  gesichter: Gesicht[];
}

/** Ist ein Gesicht so viel größer als das nächste, geht es auf dem Foto um diese Person. */
const DEUTLICH = 1.6;

/** Das Gesicht der Person; keines, wenn mehrere gleich große zu sehen sind. Wer es dann ist, wird nicht geraten. */
export function eigenesGesicht({ gesichter: [erstes, zweites] }: Fotogesichter): Gesicht | undefined {
  return erstes && (!zweites || erstes.kinn >= DEUTLICH * zweites.kinn) ? erstes : undefined;
}

/** Womit eine Person gezeigt wird: am liebsten ein Foto, auf dem nur sie zu sehen ist, sonst ihr erstes. */
export function bestesFoto<T extends { daten?: Fotogesichter }>(fotos: T[]): T | undefined {
  return fotos.find((f) => f.daten && eigenesGesicht(f.daten)) ?? fotos[0];
}

/** Anteile der Rahmenhöhe: So hoch stehen die Augen, so groß ist der Abstand von dort zum Kinn. */
const [AUGEN, KINN] = [0.42, 0.32];
/** Breite zu Höhe des Rahmens. */
export const SEITEN = 4 / 5;

/** Wie das Foto im Rahmen liegt, damit Augen und Kinn bei allen auf gleicher Höhe sind; in Prozent des Rahmens. */
export function lageImRahmen({ breite, hoehe }: Pick<Fotogesichter, "breite" | "hoehe">, { x, y, kinn }: Gesicht) {
  // Rahmenhöhen je Bildpunkt des Fotos.
  const f = KINN / kinn;
  return { width: (100 * breite * f) / SEITEN, height: 100 * hoehe * f, left: 50 - (100 * x * f) / SEITEN, top: 100 * (AUGEN - y * f) };
}
