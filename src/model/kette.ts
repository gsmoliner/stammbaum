import { alleElternVon, alleKinderVon, ereignis, familienVon, geschwisterVon, partnerIn } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";
import type { Lebenslauf } from "@/model/zeitregler";

/** So viele gemeinsame Jahre braucht es mindestens: Dann ist auch das jüngere der beiden alt genug, um sich zu erinnern. */
export const GEMEINSAME_JAHRE = 5;
/** Bis hierher gelten zwei als nahe verwandt: ein Schritt führt zu Eltern, Kindern, Geschwistern oder Partnern. */
const NAH = 3;

export interface Glied {
  person: Person;
  /** Gesicherter Zeitraum, siehe `lebenslaeufe`. */
  von: number;
  bis: number;
  /** Jahre, in denen diese Person und die vorige beide gelebt haben; fehlt beim ersten Glied. */
  gemeinsam?: [von: number, bis: number];
}

/** Nahe Verwandte mit der Zahl der Schritte dorthin. */
function nahe(baum: Stammbaum, start: Person): Map<Person, number> {
  const schritte = new Map([[start, 0]]);
  for (const [p, n] of schritte) {
    if (n === NAH) break;
    const familien = familienVon(baum, p);
    const naechste = [
      ...alleElternVon(baum, p),
      ...geschwisterVon(baum, p).map((g) => g.person),
      ...familien.flatMap((f) => partnerIn(baum, f, p) ?? []),
      ...familien.flatMap((f) => alleKinderVon(baum, f)),
    ];
    for (const q of naechste) if (!schritte.has(q)) schritte.set(q, n + 1);
  }
  schritte.delete(start);
  return schritte;
}

/**
 * Von `start` aus die kürzeste Kette zu jedem Menschen, der sich so erreichen lässt. Zwei Glieder nebeneinander sind nahe
 * verwandt und haben nachweislich gleichzeitig gelebt; mehr sagt die Kette nicht. Unter gleich kurzen gewinnt die mit den
 * engeren Verwandten.
 */
export function ketten(baum: Stammbaum, laeufe: Lebenslauf[], start: Person): Map<string, Glied[]> {
  const lauf = new Map(laeufe.map((l) => [l.person.id, l]));
  const anfang = lauf.get(start.id);
  const fertig = new Map<string, Glied[]>();
  if (!anfang) return fertig;
  let rand = new Map([[start.id, { glieder: [{ person: start, von: anfang.von, bis: anfang.bis }] as Glied[], schritte: 0 }]]);
  while (rand.size) {
    for (const [id, { glieder }] of rand) fertig.set(id, glieder);
    const naechster: typeof rand = new Map();
    for (const { glieder, schritte } of rand.values()) {
      const a = glieder.at(-1)!;
      for (const [person, weit] of nahe(baum, a.person)) {
        const b = lauf.get(person.id);
        if (!b || fertig.has(person.id)) continue;
        const gemeinsam: [number, number] = [Math.max(a.von, b.von), Math.min(a.bis, b.bis)];
        if (gemeinsam[1] - gemeinsam[0] < GEMEINSAME_JAHRE) continue;
        const summe = schritte + weit;
        if (summe >= (naechster.get(person.id)?.schritte ?? Infinity)) continue;
        naechster.set(person.id, { glieder: [...glieder, { person, von: b.von, bis: b.bis, gemeinsam }], schritte: summe });
      }
    }
    rand = naechster;
  }
  return fertig;
}

export interface Kettenziel {
  /** Zum Beispiel 18; fehlt bei „so weit wie möglich“. */
  jahrhundert?: number;
  glieder: Glied[];
}

const frueher = (x: Glied[], y: Glied[]) => x.at(-1)!.von - y.at(-1)!.von;

/** Die am weitesten zurückreichende Kette zuerst, dann je Jahrhundert die kürzeste, die hineinreicht. */
export function kettenziele(alle: Map<string, Glied[]>): Kettenziel[] {
  // Sonst hieße das Ende der Kette „Daten unbekannt“.
  const moeglich = [...alle.values()].filter((g) => g.length > 1 && ereignis(g.at(-1)!.person, "geburt")?.datum);
  if (!moeglich.length) return [];
  const [start] = moeglich[0]!;
  const weiteste = moeglich.reduce((x, y) => ((frueher(y, x) || y.length - x.length) < 0 ? y : x));
  const ziele: Kettenziel[] = [{ glieder: weiteste }];
  for (let grenze = Math.ceil(start!.von / 100) * 100 - 100; grenze > weiteste.at(-1)!.von; grenze -= 100) {
    const hinein = moeglich.filter((g) => g.at(-1)!.von < grenze);
    ziele.push({ jahrhundert: grenze / 100, glieder: hinein.reduce((x, y) => ((y.length - x.length || frueher(y, x)) < 0 ? y : x)) });
  }
  return ziele;
}

/** Bei wem die Kette beginnt: `start`, sonst der nächste Verwandte mit bekannten Jahren. Im Familien-Link fehlen sie bei Lebenden. */
export function ersterMitJahren(baum: Stammbaum, laeufe: Lebenslauf[], start: Person): Person | undefined {
  const bekannt = new Set(laeufe.filter((l) => l.bis - l.von >= GEMEINSAME_JAHRE).map((l) => l.person));
  const gesehen = new Set([start]);
  for (const p of gesehen) {
    if (bekannt.has(p)) return p;
    for (const q of nahe(baum, p).keys()) gesehen.add(q);
  }
  return undefined;
}
