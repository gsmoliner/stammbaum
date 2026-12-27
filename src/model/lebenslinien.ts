import { ereignis, familienVon, kinderVon, lebtVielleicht, nichtLeiblich, partnerIn } from "@/model/abfragen";
import { heute } from "@/model/datum";
import { vaterUndMutter } from "@/model/seiten";
import type { Datum, Person, Stammbaum, Tag } from "@/model/typen";

export type Rolle = "mitte" | "partner" | "vorfahr" | "nachkomme";

/** Ein Leben als Balken. `von` und `bis` sind gesichert; darüber hinaus weiß man nur, dass es weiterging. */
export interface Lebenslinie {
  person: Person;
  rolle: Rolle;
  zeile: number;
  von: number;
  bis: number;
  /** Geburt bzw. Tod sind nicht oder nur ungefähr bekannt. */
  vonOffen: boolean;
  bisOffen: boolean;
  lebt: boolean;
  /** Hat zugleich mit der Person in der Mitte gelebt. */
  gemeinsam: boolean;
}

export interface Lebensbild {
  linien: Lebenslinie[];
  /** Von den Eltern zum Kind, beim Jahr seiner Geburt. */
  abstammung: { schluessel: string; jahr: number; von: number; bis: number; gestrichelt?: true }[];
  jahre: { von: number; bis: number };
  /** So viele Personen stehen nicht im Bild, weil bei ihnen keine Jahreszahl eingetragen ist. */
  ohneJahr: number;
}

/** Als Kommazahl, etwa 1901,5 für Anfang Juli 1901. */
export const alsJahr = ({ j, m = 1, t = 1 }: Tag): number => j + (m - 1) / 12 + (t - 1) / 372;

/** Der gesicherte Teil eines Lebens. Fehlen Geburt oder Tod, zählen das früheste und das späteste bekannte Ereignis. */
export function lebensspanne(baum: Stammbaum, person: Person, jetzt = heute()): Pick<Lebenslinie, "von" | "bis" | "vonOffen" | "bisOffen" | "lebt"> | undefined {
  const geburt = (ereignis(person, "geburt")?.datum?.von && ereignis(person, "geburt")?.datum) || ereignis(person, "taufe")?.datum;
  const tod = (ereignis(person, "tod")?.datum?.von && ereignis(person, "tod")?.datum) || ereignis(person, "begraebnis")?.datum;
  const eigene = person.ereignisse.flatMap((e) => (e.art === "tod" || e.art === "begraebnis" ? [] : (e.datum?.von ?? [])));
  const paare = familienVon(baum, person);
  const kinder = paare.flatMap((f) => kinderVon(baum, f)).flatMap((k) => ereignis(k, "geburt")?.datum?.von ?? []);
  const belegt = [...eigene, ...kinder, ...paare.flatMap((f) => f.ereignisse.flatMap((e) => e.datum?.von ?? []))].map(alsJahr);
  const lebt = !!person.lebt || lebtVielleicht(person);
  if (!geburt?.von && !tod?.von && !belegt.length) return undefined;

  // „vor 1870“ heißt: 1870 war die Person sicher schon da. Bei „zwischen“ gilt für die Geburt das spätere Jahr.
  const start = geburt?.von && alsJahr((geburt.art === "zwischen" && geburt.bis) || geburt.von);
  const ende = tod?.von && alsJahr(tod.von);
  const von = start ?? Math.min(...belegt, ende ?? Infinity);
  const bis = lebt ? alsJahr(jetzt.von!) : (ende ?? Math.max(von, ...belegt));
  const genau = (d: Datum | undefined) => d?.art === "genau";
  return { von, bis: Math.max(von, bis), vonOffen: !genau(geburt), bisOffen: !lebt && !genau(tod), lebt };
}

/**
 * Lebenslinien: Vorfahren und Nachkommen untereinander, jede Person ein Balken über ihre Lebensjahre. Die Seite des
 * Vaters steht über der Person, die der Mutter darunter, so kreuzen sich die Linien kaum.
 */
export function berechneLebenslinien(baum: Stammbaum, person: Person, generationen: number): Lebensbild {
  const reihe: { person: Person; rolle: Rolle }[] = [];
  const da = new Set<string>();
  const dazu = (p: Person, rolle: Rolle) => {
    if (da.has(p.id)) return false;
    da.add(p.id);
    reihe.push({ person: p, rolle });
    return true;
  };
  const ahnen = (p: Person | undefined, tiefe: number) => {
    // Bei verwandten Vorfahren kommt derselbe Mensch mehrmals vor; er hat trotzdem nur ein Leben.
    if (!p || !tiefe || da.has(p.id)) return;
    const { vater, mutter } = vaterUndMutter(baum, p);
    ahnen(vater, tiefe - 1);
    dazu(p, "vorfahr");
    ahnen(mutter, tiefe - 1);
  };
  const geburtsjahr = (p: Person) => lebensspanne(baum, p)?.von ?? Infinity;
  const kinder = (p: Person, tiefe: number) => {
    if (!tiefe) return;
    for (const f of familienVon(baum, p)) {
      const partner = partnerIn(baum, f, p);
      if (p === person && partner) dazu(partner, "partner");
      const nachAlter = kinderVon(baum, f).map((k) => ({ k, jahr: geburtsjahr(k) })).sort((a, b) => (a.jahr === b.jahr ? 0 : a.jahr - b.jahr));
      for (const { k } of nachAlter) if (dazu(k, "nachkomme")) kinder(k, tiefe - 1);
    }
  };
  const { vater, mutter } = vaterUndMutter(baum, person);
  ahnen(vater, generationen);
  dazu(person, "mitte");
  kinder(person, generationen);
  ahnen(mutter, generationen);

  const meine = lebensspanne(baum, person);
  const linien: Lebenslinie[] = [];
  for (const r of reihe) {
    const spanne = lebensspanne(baum, r.person);
    if (!spanne) continue;
    const gemeinsam = r.rolle === "mitte" || (!!meine && spanne.von < meine.bis && meine.von < spanne.bis);
    linien.push({ ...r, ...spanne, zeile: linien.length, gemeinsam });
  }

  const stelle = new Map(linien.map((l) => [l.person.id, l]));
  const abstammung = linien.flatMap((kind) => {
    const beide = Object.values(vaterUndMutter(baum, kind.person)).filter((e): e is Person => !!e && stelle.has(e.id));
    const eltern = beide.map((e) => stelle.get(e.id)!.zeile);
    if (!eltern.length) return [];
    const zeilen = [...eltern, kind.zeile];
    return [{ schluessel: kind.person.id, jahr: kind.von, von: Math.min(...zeilen), bis: Math.max(...zeilen), ...(beide.some((e) => nichtLeiblich(kind.person, e.id)) && { gestrichelt: true as const }) }];
  });
  const [frueh, spaet] = [Math.min(...linien.map((l) => l.von)), Math.max(...linien.map((l) => l.bis))];
  return {
    linien,
    abstammung,
    jahre: linien.length ? { von: Math.floor((frueh - 8) / 10) * 10, bis: Math.ceil((spaet + 2) / 10) * 10 } : { von: 1900, bis: 2000 },
    ohneJahr: reihe.length - linien.length,
  };
}

/** Maße im Bild: Breite eines Jahres, Höhe einer Zeile und eines Balkens. */
export const JAHR = 6.5;
const ZEILE = 34;
export const BALKEN = 26;
/** Platz für die Jahreszahlen oben und unten und für Namen, die über den Balken hinausragen. */
export const KOPF = 46;
const RECHTS = 150;

export const xVon = ({ jahre }: Lebensbild, jahr: number) => (jahr - jahre.von) * JAHR;
export const yVon = (zeile: number) => KOPF + zeile * ZEILE + ZEILE / 2;

export const lebensrahmen = (bild: Lebensbild) => ({
  x: 0,
  y: 0,
  breite: (bild.jahre.bis - bild.jahre.von) * JAHR + RECHTS,
  hoehe: 2 * KOPF + bild.linien.length * ZEILE,
});

/** Mitte des Balkens der gewählten Person. */
export function lebensmitte(bild: Lebensbild) {
  const l = bild.linien.find((x) => x.rolle === "mitte");
  return l ? { x: xVon(bild, (l.von + l.bis) / 2), y: yVon(l.zeile) } : { x: 0, y: 0 };
}
