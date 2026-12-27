import { EREIGNIS_NAMEN } from "@/model/abfragen";
import { ortsschluessel, suchtext } from "@/model/orte";
import { vaterUndMutter } from "@/model/seiten";
import type { EreignisArt, Person, Stammbaum } from "@/model/typen";
import { nurOrt } from "@/model/wohnort";

/** So viele Orte bekommen eine eigene Farbe, die übrigen sind grau. */
export const FARBEN = 6;
export const STROM = { hoehe: 480, spalte: 236, knoten: 12, abstand: 28 };

export interface Ahne {
  person: Person;
  /** Woher der Ort stammt, z. B. „Geburt“; fehlt ohne Ort. */
  beleg?: string;
}

/** Ein Ort in einer Generation. */
export interface Station {
  schluessel: string;
  ort: string;
  /** 0 ist die Person selbst, 1 sind die Eltern. */
  generation: number;
  /** Anteil an allen Vorfahren dieser Generation, auch den unbekannten. */
  anteil: number;
  ahnen: Ahne[];
  x: number;
  y: number;
  hoehe: number;
}

/** Ein Strom behält bis zur Person die Farbe des Orts, an dem er entspringt. */
export interface Fluss {
  schluessel: string;
  /** 1 bis `FARBEN`; 0 heißt grau. */
  farbe: number;
  von: { x: number; y: number };
  bis: { x: number; y: number };
  dicke: number;
}

export interface Herkunftsbild {
  stationen: Station[];
  fluesse: Fluss[];
  /** Wo die Ströme entspringen, also bei den ältesten bekannten Vorfahren; zusammen 1. */
  ursprung: { ort: string; farbe: number; anteil: number }[];
  rahmen: { x: number; y: number; breite: number; hoehe: number };
}

const UNBEKANNT = "Ort unbekannt";
const REIHENFOLGE: EreignisArt[] = ["geburt", "taufe", "wohnort", "firmung", "tod", "begraebnis"];

/** Nur der Ort selbst: „Musterdorf 7 vlg. Muster, Land“ → „Musterdorf“. */
export function ortsname(angabe: string): string {
  return suchtext(angabe).split(",")[0]!.replace(/\s+vlg\b.*$/i, "").trim();
}

/** Wo jemand herkommt: der Geburtsort, sonst der nächstbeste Ort aus dem Leben. */
export function herkunftsort(baum: Stammbaum, person: Person): { ort: string; beleg?: string; lage?: string } {
  for (const art of REIHENFOLGE) {
    for (const e of person.ereignisse) {
      const ort = e.art === art && e.ort ? ortsname(art === "wohnort" ? (nurOrt(e.ort) ?? "") : e.ort) : "";
      if (!ort) continue;
      const lage = baum.orte[ortsschluessel(e.ort!)];
      return { ort, beleg: EREIGNIS_NAMEN[art], ...(lage?.lat !== undefined && { lage: `${lage.lat} ${lage.lon}` }) };
    }
  }
  return { ort: UNBEKANNT };
}

/**
 * Herkunft als Fluss: rechts die Person, nach links je Generation eine Spalte mit den Orten der Vorfahren. Jeder
 * Elternteil zählt halb so viel wie das Kind; wo Eltern fehlen, entspringt der Strom.
 */
export function berechneHerkunft(baum: Stammbaum, start: Person, generationen: number): Herkunftsbild {
  const orte = new Map<string, { ort: string; anteil: number; ursprung: number }>();
  const lagen = new Map<string, string>();
  const stationen = new Map<string, Station>();
  const verbindungen = new Map<string, { von: Station; bis: Station; quelle: string; anteil: number }>();

  const besuche = (person: Person, generation: number, anteil: number): { station: Station; quellen: Map<string, number> } => {
    const { ort, beleg, lage } = herkunftsort(baum, person);
    // Verschiedene Namen für dieselbe Stelle auf der Karte sind ein Ort.
    const schluessel = beleg ? ((lage && lagen.get(lage)) ?? ort.toLowerCase()) : "";
    if (lage && !lagen.has(lage)) lagen.set(lage, schluessel);
    const platz = `${generation} ${schluessel}`;
    let s = stationen.get(platz);
    if (!s) stationen.set(platz, (s = { schluessel: platz, ort, generation, anteil: 0, ahnen: [], x: -generation * STROM.spalte, y: 0, hoehe: 0 }));
    s.anteil += anteil;
    // Wer über zwei Linien Vorfahr ist, zählt doppelt, steht aber nur einmal in der Liste.
    if (!s.ahnen.some((a) => a.person === person)) s.ahnen.push({ person, beleg });
    const eltern = generation < generationen ? Object.values(vaterUndMutter(baum, person)).filter((e) => !!e) : [];
    const o = orte.get(schluessel) ?? { ort, anteil: 0, ursprung: 0 };
    o.anteil += anteil;
    o.ursprung += (anteil * (2 - eltern.length)) / 2;
    orte.set(schluessel, o);
    const quellen = new Map(eltern.length < 2 ? [[schluessel, (anteil * (2 - eltern.length)) / 2]] : []);
    for (const e of eltern) {
      const zufluss = besuche(e, generation + 1, anteil / 2);
      for (const [quelle, menge] of zufluss.quellen) {
        quellen.set(quelle, (quellen.get(quelle) ?? 0) + menge);
        const weg = `${zufluss.station.schluessel}>${platz}>${quelle}`;
        const v = verbindungen.get(weg) ?? { von: zufluss.station, bis: s, quelle, anteil: 0 };
        v.anteil += menge;
        verbindungen.set(weg, v);
      }
    }
    return { station: s, quellen };
  };
  besuche(start, 0, 1);

  // Farben nach Ursprung vergeben: Um den geht es im Bild.
  const gereiht = [...orte].sort(([a, x], [b, y]) => y.ursprung - x.ursprung || y.anteil - x.anteil || (a < b ? -1 : 1));
  const farben = new Map(gereiht.filter(([k]) => k).slice(0, FARBEN).map(([k], i) => [k, i + 1]));
  const alle = [...stationen.values()];
  for (const s of alle) {
    s.hoehe = Math.max(3, s.anteil * STROM.hoehe);
  }

  const wege = [...verbindungen.values()];
  const tiefste = Math.max(...alle.map((s) => s.generation));
  for (let g = 0; g <= tiefste; g++) {
    const spalte = alle.filter((s) => s.generation === g);
    const lage = new Map(
      spalte.map((s) => {
        const raus = wege.filter((w) => w.von === s);
        const summe = raus.reduce((n, w) => n + w.anteil, 0);
        return [s, summe ? raus.reduce((n, w) => n + (w.bis.y + w.bis.hoehe / 2) * w.anteil, 0) / summe : 0];
      }),
    );
    spalte.sort((a, b) => lage.get(a)! - lage.get(b)!);
    let y = -(spalte.reduce((n, s) => n + s.hoehe, 0) + (spalte.length - 1) * STROM.abstand) / 2;
    for (const s of spalte) {
      s.y = y;
      y += s.hoehe + STROM.abstand;
    }
  }

  const belegt = { von: new Map<Station, number>(), bis: new Map<Station, number>() };
  const nimm = (seite: "von" | "bis", s: Station, dicke: number) => {
    const schon = belegt[seite].get(s) ?? 0;
    belegt[seite].set(s, schon + dicke);
    return s.y + schon + dicke / 2;
  };
  const dicke = (w: { anteil: number }) => w.anteil * STROM.hoehe;
  const enden = new Map(wege.map((w) => [w, { von: 0, bis: 0 }]));
  // Wo mehrere Ströme an einem Ort zusammenkommen, liegen sie in der Reihenfolge der Orte gegenüber, dann nach Farbe.
  const rang = new Map(gereiht.map(([k], i) => [k, i]));
  const nachFarbe = (a: { quelle: string }, b: { quelle: string }) => rang.get(a.quelle)! - rang.get(b.quelle)!;
  for (const w of [...wege].sort((a, b) => a.von.y - b.von.y || nachFarbe(a, b))) enden.get(w)!.bis = nimm("bis", w.bis, dicke(w));
  for (const w of [...wege].sort((a, b) => a.bis.y - b.bis.y || nachFarbe(a, b))) enden.get(w)!.von = nimm("von", w.von, dicke(w));
  const fluesse = wege.map((w) => ({
    schluessel: `${w.von.schluessel}>${w.bis.schluessel}>${w.quelle}`,
    farbe: farben.get(w.quelle) ?? 0,
    von: { x: w.von.x + STROM.knoten, y: enden.get(w)!.von },
    bis: { x: w.bis.x, y: enden.get(w)!.bis },
    dicke: dicke(w),
  }));

  const ursprung: Herkunftsbild["ursprung"] = gereiht.filter(([k, o]) => farben.has(k) && o.ursprung > 0).map(([k, o]) => ({ ort: o.ort, farbe: farben.get(k)!, anteil: o.ursprung }));
  const [ohneOrt, uebrige] = [orte.get("")?.ursprung ?? 0, gereiht.filter(([k]) => k && !farben.has(k)).reduce((n, [, o]) => n + o.ursprung, 0)];
  if (uebrige) ursprung.push({ ort: "Andere Orte", farbe: 0, anteil: uebrige });
  if (ohneOrt) ursprung.push({ ort: UNBEKANNT, farbe: 0, anteil: ohneOrt });

  const [oben, unten] = [Math.min(...alle.map((s) => s.y)), Math.max(...alle.map((s) => s.y + s.hoehe))];
  const links = -tiefste * STROM.spalte;
  return { stationen: alle, fluesse, ursprung, rahmen: { x: links, y: oben, breite: STROM.spalte - links, hoehe: unten - oben } };
}

/** „Eltern“, „Großeltern“, „Urgroßeltern“, „Ururgroßeltern“, „3× Urgroßeltern“ … */
export function generationsname(generation: number): string {
  if (generation < 3) return ["", "Eltern", "Großeltern"][generation]!;
  return generation < 5 ? `${generation === 3 ? "Urg" : "Ururg"}roßeltern` : `${generation - 2}× Urgroßeltern`;
}

/** Platz über dem Bild und für die Liste der Ursprünge darunter. */
const KOPF = 56;
export const FUSS = 40;
export const ZEILE = 30;
export const JE_ZEILE = 4;
export const LEGENDE = 250;

export function herkunftsrahmen({ rahmen: r, ursprung }: Herkunftsbild) {
  const zeilen = Math.ceil(ursprung.length / JE_ZEILE);
  return { x: r.x - 20, y: r.y - KOPF, breite: Math.max(r.breite, JE_ZEILE * LEGENDE) + 20, hoehe: KOPF + r.hoehe + FUSS + (zeilen + 1) * ZEILE };
}

export const prozent = (anteil: number) => (anteil < 0.01 ? "unter 1 %" : `${Math.round(anteil * 100)} %`);

/** Wer hinter einer Station steht, für die Liste beim Antippen. */
export const belegtext = (beleg: string | undefined, person: Person) =>
  !beleg ? "kein Ort eingetragen" : beleg === "Geburt" ? "dort geboren" : `Ort aus: ${beleg}${person.ereignisse.some((e) => e.art === "geburt" && e.ort) ? "" : ", Geburtsort fehlt"}`;
