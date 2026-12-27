import { elternVon, ereignis, nachkommenIds, vorfahrenIds } from "@/model/abfragen";
import { ortsschluessel, suchtext } from "@/model/orte";
import type { Person, Stammbaum } from "@/model/typen";
import { vaterUndMutter } from "@/model/seiten";

export interface Stelle {
  schluessel: string;
  name: string;
  lat: number;
  lon: number;
  /** Eingetragen ist nur ein Land oder Bundesland; der Punkt liegt irgendwo darin. */
  ungefaehr: boolean;
}
export interface Weg {
  seite: "vater" | "mutter";
  elternteil: Person;
  von: Stelle;
  km: number;
}
/** Eine Geburt: woher die Eltern kommen und wo das Kind zur Welt kommt. */
export interface Ankunft {
  person: Person;
  ort: Stelle;
  jahr: number;
  wege: Weg[];
  /** Eltern, deren Geburtsort nicht auf der Karte ist. */
  ohneOrt: Person[];
  /** Sekunden ab Beginn; davor wachsen die Linien. */
  zeit: number;
  /** Generationen bis zur gewählten Person; fehlt bei allen, die keine Vorfahren sind. */
  ahn?: number;
}
export type Umfang = "vorfahren" | "nachkommen" | "alle";
export interface Wanderung {
  ankuenfte: Ankunft[];
  dauer: number;
  dicht: boolean;
  /** Diese fehlen, weil Jahr oder Ort der Geburt nicht bekannt ist. */
  fehlen: number;
  /** Bei diesen ist beides eingetragen, der Ort hat nur noch keine Lage auf der Karte. */
  ohneLage: number;
  weiteste?: { weg: Weg; ankunft: Ankunft };
}

/** Wer nur so etwas einträgt, meint keinen Ort: Der Punkt auf der Karte liegt irgendwo darin. */
const GEBIETE = new Set([
  "österreich", "burgenland", "kärnten", "niederösterreich", "oberösterreich", "steiermark", "tirol", "südtirol", "osttirol", "vorarlberg",
  "deutschland", "bayern", "schweiz", "liechtenstein", "italien", "slowenien", "krain", "kroatien", "jugoslawien", "serbien", "bosnien", "ungarn", "slowakei", "tschechien", "böhmen", "mähren", "polen", "galizien",
  "rumänien", "siebenbürgen", "russland", "ukraine", "frankreich", "spanien", "niederlande", "england", "großbritannien", "usa", "amerika", "kanada", "brasilien", "argentinien", "australien", "südafrika",
]);
const nurGebiet = (angabe: string) => ortsschluessel(angabe).split(", ").every((t) => GEBIETE.has(t));

/** Luftlinie in Kilometern. */
export function entfernung(a: Pick<Stelle, "lat" | "lon">, b: Pick<Stelle, "lat" | "lon">): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const geburtsort = (person: Person) => ereignis(person, "geburt")?.ort || ereignis(person, "taufe")?.ort;

function geburtsstelle(baum: Stammbaum, person: Person): Stelle | undefined {
  const angabe = geburtsort(person);
  if (!angabe) return undefined;
  const lage = baum.orte[ortsschluessel(angabe)];
  if (lage?.lat === undefined || lage.lon === undefined) return undefined;
  const name = suchtext(angabe).split(/,| - /)[0]!.trim();
  // Verschiedene Schreibweisen desselben Orts haben dieselbe Lage.
  return { schluessel: `${lage.lat.toFixed(3)} ${lage.lon.toFixed(3)}`, name, lat: lage.lat, lon: lage.lon, ungefaehr: nurGebiet(angabe) };
}

function geburtsjahr(person: Person): number | undefined {
  const datum = [ereignis(person, "geburt")?.datum, ereignis(person, "taufe")?.datum].find((d) => d?.von && d.art !== "freitext");
  return datum?.von && datum.von.j + ((datum.von.m ?? 6.5) - 1) / 12;
}

/** Wie viele Generationen jeder Vorfahr zurückliegt. */
function generationen(baum: Stammbaum, start: Person): Map<string, number> {
  const weit = new Map([[start.id, 0]]);
  // Die Schleife läuft auch über alles, was sie selbst anhängt.
  for (const [id, n] of weit) for (const e of elternVon(baum, baum.personen[id]!)) if (!weit.has(e.id)) weit.set(e.id, n + 1);
  return weit;
}

/** Vor der ersten und nach der letzten Geburt. */
const VORLAUF = 2.5;
const NACHLAUF = 5;

export function berechneWanderung(baum: Stammbaum, start: Person, umfang: Umfang): Wanderung {
  const ahnen = generationen(baum, start);
  const ids = new Set(umfang === "alle" ? Object.keys(baum.personen) : [start.id, ...vorfahrenIds(baum, start.id), ...(umfang === "nachkommen" ? nachkommenIds(baum, start.id) : [])]);
  const ankuenfte: Ankunft[] = [];
  let ohneLage = 0;
  for (const id of ids) {
    const person = baum.personen[id]!;
    const [ort, jahr] = [geburtsstelle(baum, person), geburtsjahr(person)];
    if (!ort || jahr === undefined) {
      if (jahr !== undefined && ortsschluessel(geburtsort(person) ?? "")) ohneLage += 1;
      continue;
    }
    const { vater, mutter } = vaterUndMutter(baum, person);
    const wege: Weg[] = [];
    const ohneOrt: Person[] = [];
    for (const [seite, elternteil] of [["vater", vater], ["mutter", mutter]] as const) {
      if (!elternteil) continue;
      const von = geburtsstelle(baum, elternteil);
      if (von) wege.push({ seite, elternteil, von, km: entfernung(von, ort) });
      else ohneOrt.push(elternteil);
    }
    ankuenfte.push({ person, ort, jahr, wege, ohneOrt, zeit: 0, ahn: ahnen.get(id) });
  }
  ankuenfte.sort((a, b) => a.jahr - b.jahr);
  // Bei wenigen Geburten bleibt Zeit zum Mitlesen. Bei vielen läuft es schneller und hält nur bei weiten Wegen kurz an.
  const dicht = ankuenfte.length > 90;
  const schritt = dicht ? 45 / ankuenfte.length : 2.6;
  const weit = (a: Ankunft) => a.wege.some((w) => w.km > 100);
  let zeit = VORLAUF;
  ankuenfte.forEach((a, i) => {
    const vorher = ankuenfte[i - 1];
    if (vorher && dicht && (weit(a) || weit(vorher))) zeit += weit(a) && weit(vorher) && a.ort.schluessel === vorher.ort.schluessel ? 0.4 : 1.7;
    else if (vorher) zeit += schritt * Math.min(1.35, 0.75 + (a.jahr - vorher.jahr) / 30);
    a.zeit = zeit;
  });
  const alle = ankuenfte.flatMap((ankunft) => ankunft.wege.filter((w) => !w.von.ungefaehr && !ankunft.ort.ungefaehr).map((weg) => ({ weg, ankunft })));
  return {
    ankuenfte,
    dicht,
    dauer: zeit + NACHLAUF,
    ohneLage,
    fehlen: ids.size - ankuenfte.length - ohneLage,
    weiteste: alle.length ? alle.reduce((a, b) => (b.weg.km > a.weg.km ? b : a)) : undefined,
  };
}

/** Jahr zu einem Zeitpunkt, dazwischen gleichmäßig. */
export function jahrBei({ ankuenfte }: Wanderung, zeit: number): number {
  const i = ankuenfte.findIndex((a) => a.zeit > zeit);
  if (i < 0) return Math.floor(ankuenfte.at(-1)?.jahr ?? 0);
  const [a, b] = [ankuenfte[i - 1], ankuenfte[i]!];
  if (!a) return Math.floor(b.jahr);
  return Math.floor(a.jahr + ((zeit - a.zeit) / Math.max(b.zeit - a.zeit, 0.01)) * (b.jahr - a.jahr));
}

/** Ein Kartenausschnitt und ab wann er gilt. */
export interface Szene {
  ab: number;
  stellen: Stelle[];
}
/** So viele Sekunden, bevor ein Kind zur Welt kommt, beginnen seine Linien zu wachsen. */
export const WACHSEN = 1.5;
/** So lange bleibt ein Ausschnitt mindestens stehen, sonst wird einem beim Zusehen schwindlig. */
const MINDESTENS = 4;
/** Um so viele Zoomstufen darf es für einen gemeinsamen Ausschnitt gröber werden. */
const NACHGEBEN = 1;

/**
 * Teilt den Ablauf in wenige feste Ausschnitte. Eine Kamera, die ständig mitfährt, müsste dauernd neue Kartenbilder laden,
 * und OpenStreetMap bittet um Sparsamkeit. `zoomFuer` sagt, wie nah man an alle Stellen herangehen kann.
 */
export function szenen({ ankuenfte }: Wanderung, zoomFuer: (stellen: Stelle[]) => number): Szene[] {
  const liste: (Szene & { naechste: number })[] = [];
  for (const a of ankuenfte) {
    const stellen = [a.ort, ...a.wege.map((w) => w.von)];
    const eigener = zoomFuer(stellen);
    const beginn = a.zeit - WACHSEN - 0.7;
    const szene = liste.at(-1);
    if (szene) {
      const gemeinsam = [...szene.stellen, ...stellen];
      const naechste = Math.max(szene.naechste, eigener);
      if (beginn - szene.ab < MINDESTENS || zoomFuer(gemeinsam) >= naechste - NACHGEBEN) {
        szene.stellen = gemeinsam;
        szene.naechste = naechste;
        continue;
      }
    }
    liste.push({ ab: szene ? beginn : 0, stellen, naechste: eigener });
  }
  const letzte = ankuenfte.at(-1);
  if (letzte && liste.length > 1) liste.push({ ab: letzte.zeit + 1.6, stellen: liste.flatMap((s) => s.stellen), naechste: 0 });
  return liste.map(({ ab, stellen }) => ({ ab, stellen }));
}
