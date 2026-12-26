import { ereignis, familienVon, kinderVon, partnerIds, partnerIn } from "@/model/abfragen";
import { alsJahr } from "@/model/lebenslinien";
import type { Datum, Familie, Person, Stammbaum } from "@/model/typen";

/** Maße des Blattes: Seitenverhältnis wie A4, A3 und A2 im Hochformat. */
export const BLATT = { breite: 1000, hoehe: 1414, mitte: { x: 500, y: 512 }, holz: 420, rinde: 16 };

export interface Jahresring {
  jahrzehnt: number;
  innen: number;
  aussen: number;
  geburten: number;
}

export interface Ringpunkt {
  schluessel: string;
  art: "geburt" | "hochzeit";
  /** Bei einer Hochzeit beide. */
  personen: Person[];
  jahr: number;
  /** 0 ist der 1. Jänner und zeigt nach oben, dann im Uhrzeigersinn. */
  winkel: number;
  radius: number;
  /** Gehört zur gewählten Person: sie selbst, ihre Hochzeiten, ihre Kinder. */
  nah?: "selbst" | "hochzeit" | "kind";
  datum: Datum;
}

export interface Ringbild {
  ringe: Jahresring[];
  punkte: Ringpunkt[];
  kriege: { name: string; innen: number; aussen: number }[];
  geburten: number;
  hochzeiten: number;
  /** Ohne genauen Tag lässt sich kein Punkt setzen; in der Breite der Ringe zählen diese Geburten mit. */
  ohneTag: number;
}

const KRIEGE = [
  { name: "Erster Weltkrieg", von: 1914 + 6.9 / 12, bis: 1918 + 10.3 / 12 },
  { name: "Zweiter Weltkrieg", von: 1939 + 8 / 12, bis: 1945 + 4.2 / 12 },
];

/** Bis zu diesem Radius steht die Mitte leer, damit der erste Ring nicht zum Punkt wird. */
const MARK = 14;

/** Ringe wachsen nicht kreisrund. Für alle Ringe gleich, darum berühren sie einander nie. */
export const wuchs = (winkel: number) => 1 + 0.016 * Math.sin(winkel * 2 + 0.9) + 0.01 * Math.sin(winkel * 3 + 2.1) + 0.0045 * Math.sin(winkel * 7 + 0.4);

export function ringstelle(winkel: number, radius: number): { x: number; y: number } {
  const r = radius * wuchs(winkel);
  return { x: BLATT.mitte.x + r * Math.sin(winkel), y: BLATT.mitte.y - r * Math.cos(winkel) };
}

const mitTag = (d: Datum | undefined): d is Datum => !!d?.von?.m && !!d.von.t && d.art === "genau";

/** Baumscheibe der ganzen Familie: ein Ring je Jahrzehnt, umso breiter, je mehr Kinder geboren wurden. */
export function berechneJahresringe(baum: Stammbaum, person: Person | undefined, heuer = new Date().getFullYear()): Ringbild {
  const geburten = Object.values(baum.personen).flatMap((p) => {
    const datum = [ereignis(p, "geburt")?.datum, ereignis(p, "taufe")?.datum].find((d) => d?.von);
    return datum ? [{ p, datum }] : [];
  });
  const hochzeiten = Object.values(baum.familien).flatMap((f) => {
    const datum = ereignis(f, "heirat")?.datum;
    return datum?.von ? [{ f, datum }] : [];
  });
  const jahrzehnt = (d: Datum) => Math.floor(d.von!.j / 10) * 10;
  const alle = [...geburten, ...hochzeiten].map((x) => jahrzehnt(x.datum));
  const erstes = Math.min(...alle, Math.floor(heuer / 10) * 10);
  const letztes = Math.max(...alle, Math.floor(heuer / 10) * 10);
  const zahl = new Map<number, number>();
  for (const { datum } of geburten) zahl.set(jahrzehnt(datum), (zahl.get(jahrzehnt(datum)) ?? 0) + 1);

  const anzahl = (letztes - erstes) / 10 + 1;
  // Die Hälfte des Platzes teilen sich alle Ringe gleich, der Rest wächst mit den Geburten.
  const platz = BLATT.holz - MARK;
  const sockel = platz / 2 / anzahl;
  const jeGeburt = geburten.length ? platz / 2 / geburten.length : 0;
  const ringe: Jahresring[] = [];
  let r = geburten.length ? MARK : BLATT.holz / 2;
  for (let j = erstes; j <= letztes; j += 10) {
    const n = zahl.get(j) ?? 0;
    const aussen = r + sockel + n * jeGeburt;
    ringe.push({ jahrzehnt: j, innen: r, aussen, geburten: n });
    r = aussen;
  }
  const radius = (jahr: number) => {
    const ring = ringe[Math.min(ringe.length - 1, Math.floor((jahr - erstes) / 10))]!;
    return ring.innen + ((ring.aussen - ring.innen) * (jahr - ring.jahrzehnt)) / 10;
  };

  const kinder = new Set(person ? familienVon(baum, person).flatMap((f) => kinderVon(baum, f)) : []);
  const stelle = (datum: Datum) => {
    const jahr = alsJahr(datum.von!);
    return { jahr, datum, winkel: (jahr % 1) * 2 * Math.PI, radius: radius(jahr) };
  };
  const meine = (f: Familie) => !!person && partnerIds(f).includes(person.id);
  const punkte: Ringpunkt[] = [
    ...hochzeiten.filter((h) => mitTag(h.datum)).map(({ f, datum }): Ringpunkt => ({
      schluessel: f.id,
      art: "hochzeit",
      // Zuerst die gewählte Person, damit die Beschriftung den Partner nennen kann.
      personen: meine(f) ? [person!, partnerIn(baum, f, person!)].filter((p) => !!p) : partnerIds(f).flatMap((id) => baum.personen[id] ?? []),
      ...(meine(f) && { nah: "hochzeit" }),
      ...stelle(datum),
    })),
    ...geburten.filter((g) => mitTag(g.datum)).map(({ p, datum }): Ringpunkt => ({
      schluessel: p.id,
      art: "geburt",
      personen: [p],
      ...(p === person ? { nah: "selbst" } : kinder.has(p) && { nah: "kind" }),
      ...stelle(datum),
    })),
  ];
  return {
    ringe,
    punkte,
    kriege: KRIEGE.filter((k) => k.von >= erstes && k.bis <= letztes + 10).map((k) => ({ name: k.name, innen: radius(k.von), aussen: radius(k.bis) })),
    geburten: geburten.length,
    hochzeiten: hochzeiten.length,
    ohneTag: geburten.filter((g) => !mitTag(g.datum)).length,
  };
}
