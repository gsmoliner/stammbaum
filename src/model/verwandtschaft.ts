import { elternVon, ereignis, familienVon, kinderVon, partnerIn } from "@/model/abfragen";
import type { Geschlecht, Person, Stammbaum } from "@/model/typen";

/** Bezeichnung für Mann, Frau und unbekannt. */
type Wort = Record<Geschlecht, string>;
const wort = (m: string, w: string, u = `${m}/${w}`): Wort => ({ m, w, u });

export interface Schritt {
  person: Person;
  /** Was diese Person für die vorige im Weg ist, z. B. „Mutter“; beim ersten leer. */
  wie?: string;
}

export interface Verwandtschaft {
  /** Was B für A ist, z. B. „Cousine 2. Grades“. Fehlt, wenn es dafür kein Wort gibt. */
  name?: string;
  /** Der Weg von A zu B. */
  weg: Schritt[];
  /** Gemeinsame Vorfahren, mitsamt den Wegen von dort hinunter. */
  ueber?: { vorfahren: Person[]; zuA: Person[]; zuB: Person[] };
}

const PARTNER = wort("Partner", "Partnerin", "Partner/in");
const FRUEHER = wort("früherer Partner", "frühere Partnerin", "frühere/r Partner/in");

const vorsilbe = (n: number, wert: string) => (n <= 0 ? wert : `${"Ur".repeat(n - 1)}${n > 1 ? "groß" : "Groß"}${wert.toLowerCase()}`);
const jeGeschlecht = (w: Wort, f: (s: string) => string): Wort => ({ m: f(w.m), w: f(w.w), u: f(w.u) });

/** Wie heißt jemand, der vom gemeinsamen Vorfahren `b` Generationen entfernt ist, für jemanden mit Abstand `a`? */
export function blutsname(a: number, b: number): Wort {
  if (a === 0) {
    if (b === 1) return wort("Sohn", "Tochter", "Kind");
    const ur = "Ur".repeat(b - 2);
    return jeGeschlecht(wort("Enkel", "Enkelin"), (s) => (ur ? ur.charAt(0) + ur.slice(1).toLowerCase() + s.toLowerCase() : s));
  }
  if (b === 0) return ahn(a - 1, wort("Vater", "Mutter", "Elternteil"));
  if (a === 1 && b === 1) return wort("Bruder", "Schwester", "Geschwister");
  const grad = Math.min(a, b);
  const zusatz = (n: number) => (n > 1 ? ` ${n}. Grades` : "");
  if (a === b) return jeGeschlecht(wort("Cousin", "Cousine"), (s) => s + zusatz(grad - 1));
  const w = a > b ? wort("Onkel", "Tante") : wort("Neffe", "Nichte");
  return jeGeschlecht(ahn(Math.abs(a - b) - 1, w), (s) => s + zusatz(grad));
}

/** „Vater“, „Großvater“, „Urgroßvater“, „Ururgroßvater“ … */
function ahn(n: number, w: Wort): Wort {
  return jeGeschlecht(w, (s) => {
    const mit = vorsilbe(n, s);
    return mit.charAt(0) + mit.slice(1).toLowerCase();
  });
}

/** Vorfahren samt sich selbst, je mit dem kürzesten Weg dorthin (ohne sich selbst). */
function ahnenwege(baum: Stammbaum, start: Person): Map<string, Person[]> {
  const wege = new Map<string, Person[]>([[start.id, []]]);
  const offen = [start];
  for (const p of offen) {
    for (const e of elternVon(baum, p)) {
      if (wege.has(e.id)) continue;
      wege.set(e.id, [...wege.get(p.id)!, e]);
      offen.push(e);
    }
  }
  return wege;
}

function blutsverwandt(baum: Stammbaum, a: Person, b: Person): (Verwandtschaft & { a: number; b: number }) | undefined {
  const wegeA = ahnenwege(baum, a);
  const wegeB = ahnenwege(baum, b);
  const gemeinsam = [...wegeA].flatMap(([id, wegA]) => {
    const wegB = wegeB.get(id);
    return wegB ? [{ id, wegA, wegB, laenge: wegA.length + wegB.length }] : [];
  });
  const naechster = gemeinsam.reduce<(typeof gemeinsam)[number] | undefined>((x, y) => (!x || y.laenge < x.laenge ? y : x), undefined);
  if (!naechster) return undefined;
  const { wegA, wegB } = naechster;
  let name = blutsname(wegA.length, wegB.length)[b.geschlecht];
  if (wegA.length === 1 && wegB.length === 1 && a.elternFamilieId !== b.elternFamilieId) name = `Halb${name.toLowerCase()}`;

  const hinunter = [b, ...wegB].reverse().slice(1);
  const weg = [
    { person: a },
    ...wegA.map((person) => ({ person, wie: blutsname(1, 0)[person.geschlecht] })),
    ...hinunter.map((person) => ({ person, wie: blutsname(0, 1)[person.geschlecht] })),
  ];
  const vorfahr = [a, ...wegA].at(-1)!;
  // Kommen beide über dieselbe Ehe, gehört auch der andere Teil des Paares zu den gemeinsamen Vorfahren.
  const kindA = [a, ...wegA].at(-2);
  const kindB = [b, ...wegB].at(-2);
  const paar = kindA && kindB && kindA.elternFamilieId === kindB.elternFamilieId ? elternVon(baum, kindA) : [vorfahr];
  const ueber =
    wegA.length && wegB.length ? { vorfahren: paar, zuA: [a, ...wegA.slice(0, -1)].reverse(), zuB: hinunter } : undefined;
  return { name, weg, ueber, a: wegA.length, b: wegB.length };
}

function partnerVon(baum: Stammbaum, person: Person): { person: Person; getrennt: boolean }[] {
  return familienVon(baum, person).flatMap((f) => {
    const p = partnerIn(baum, f, person);
    return p ? [{ person: p, getrennt: !!ereignis(f, "scheidung") }] : [];
  });
}

/** Schwäger und Schwiegerleute, die im Deutschen einen eigenen Namen haben. Schlüssel: Abstände zum Vorfahren. */
const UEBER_EIGENEN_PARTNER: Record<string, Wort> = {
  "1 0": wort("Schwiegervater", "Schwiegermutter", "Schwiegerelternteil"),
  "1 1": wort("Schwager", "Schwägerin"),
  "0 1": wort("Stiefsohn", "Stieftochter", "Stiefkind"),
};
const ALS_PARTNER: Record<string, Wort> = {
  "0 1": wort("Schwiegersohn", "Schwiegertochter", "Schwiegerkind"),
  "1 1": wort("Schwager", "Schwägerin"),
  "1 0": wort("Stiefvater", "Stiefmutter", "Stiefelternteil"),
};

/** Wie B mit A verwandt ist: zuerst über gemeinsame Vorfahren, dann über eine Ehe, sonst über den kürzesten Weg. */
export function verwandtschaft(baum: Stammbaum, a: Person, b: Person): Verwandtschaft | undefined {
  const blut = blutsverwandt(baum, a, b);
  if (blut) return blut;
  const direkt = partnerVon(baum, a).find((p) => p.person.id === b.id);
  if (direkt) {
    const name = (direkt.getrennt ? FRUEHER : PARTNER)[b.geschlecht];
    return { name, weg: [{ person: a }, { person: b, wie: name }] };
  }

  const moeglich: (Verwandtschaft & { laenge: number })[] = [];
  for (const { person: p, getrennt } of partnerVon(baum, a)) {
    const v = blutsverwandt(baum, p, b);
    if (!v) continue;
    const name = getrennt ? undefined : UEBER_EIGENEN_PARTNER[`${v.a} ${v.b}`]?.[b.geschlecht];
    const wie = (getrennt ? FRUEHER : PARTNER)[p.geschlecht];
    moeglich.push({ name, weg: [{ person: a }, { person: p, wie }, ...v.weg.slice(1)], laenge: v.a + v.b + (getrennt ? 0.5 : 0) });
  }
  for (const { person: p, getrennt } of partnerVon(baum, b)) {
    const v = blutsverwandt(baum, a, p);
    if (!v) continue;
    const name = getrennt ? undefined : ALS_PARTNER[`${v.a} ${v.b}`]?.[b.geschlecht];
    const wie = (getrennt ? FRUEHER : PARTNER)[b.geschlecht];
    moeglich.push({ name, weg: [...v.weg, { person: b, wie }], laenge: v.a + v.b + (getrennt ? 0.5 : 0) });
  }
  if (moeglich.length) return moeglich.reduce((x, y) => (y.laenge < x.laenge ? y : x));
  return kuerzesterWeg(baum, a, b);
}

function kuerzesterWeg(baum: Stammbaum, a: Person, b: Person): Verwandtschaft | undefined {
  const wege = new Map<string, Schritt[]>([[a.id, [{ person: a }]]]);
  const offen = [a];
  for (const p of offen) {
    if (p.id === b.id) return { weg: wege.get(p.id)! };
    const naechste: Schritt[] = [
      ...elternVon(baum, p).map((person) => ({ person, wie: blutsname(1, 0)[person.geschlecht] })),
      ...familienVon(baum, p).flatMap((f) => kinderVon(baum, f)).map((person) => ({ person, wie: blutsname(0, 1)[person.geschlecht] })),
      ...partnerVon(baum, p).map(({ person, getrennt }) => ({ person, wie: (getrennt ? FRUEHER : PARTNER)[person.geschlecht] })),
    ];
    for (const s of naechste) {
      if (wege.has(s.person.id)) continue;
      wege.set(s.person.id, [...wege.get(p.id)!, s]);
      offen.push(s.person);
    }
  }
  return undefined;
}
