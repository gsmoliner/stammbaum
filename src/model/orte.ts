import { EREIGNIS_NAMEN, kurzName, nachkommenIds, partnerIds, vorfahrenIds } from "@/model/abfragen";
import type { Urheber } from "@/model/bearbeiten";
import { bewerteWort, vereinfache } from "@/model/suche";
import type { Basis, Ereignis, EreignisArt, Ort, Person, Stammbaum } from "@/model/typen";

const HAUSNUMMER = /\s+(Nr\.?\s*)?\d+\s?[a-z]?(?=\s|$)/gi;
const TRENNER = /\s*[,/;]\s*/;

/**
 * Ortsangabe, wie sie gesucht wird: ohne Hausnummer (fremde Dienste geht sie nichts an) und mit ausgeschriebenen
 * Abkürzungen. „St. Beispiel a.d. Probe 7, Land/Staat“ → „St. Beispiel an der Probe, Land, Staat“.
 */
export function suchtext(angabe: string): string {
  const teile = angabe
    .replace(/\ba\.\s*d\.\s*/gi, "an der ")
    .replace(/\bi\.\s*d\.\s*/gi, "in der ")
    .replace(/\bi\.\s*/gi, "im ")
    .replace(/\bb\.\s*/gi, "bei ")
    .replace(/\bSt\.\s*/g, "St. ")
    .split(TRENNER)
    .map((t) => t.replace(HAUSNUMMER, "").replace(/\s+/g, " ").trim())
    .filter((t) => t && !/^\d+$/.test(t));
  return teile.filter((t, i) => teile.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i).join(", ");
}

/** Unter diesem Schlüssel stehen die Koordinaten in `Stammbaum.orte`; Schreibweisen mit Hausnummer fallen zusammen. */
export const ortsschluessel = (angabe: string) => suchtext(angabe).toLowerCase();

export interface Ortseintrag {
  art: EreignisArt;
  /** Bei einer Heirat beide. */
  personen: Person[];
  jahr?: number;
}

export interface Kartenort {
  schluessel: string;
  name: string;
  ort?: Ort;
  eintraege: Ortseintrag[];
  /** Alle Namen für diese Stelle, der häufigste zuerst. */
  schreibweisen: { schluessel: string; name: string }[];
}

export interface Ortsfilter {
  /** Nur diese Person mit ihren Vorfahren und Nachkommen. */
  personId?: string;
  von?: number;
  bis?: number;
}

/** Alle Orte mit dem, was dort geschah, die häufigsten zuerst. Namen mit derselben Lage zählen als ein Ort. */
export function kartenorte(baum: Stammbaum, { personId, von, bis }: Ortsfilter = {}): Kartenort[] {
  const nur = personId ? new Set([personId, ...vorfahrenIds(baum, personId), ...nachkommenIds(baum, personId)]) : undefined;
  const eintraege: { angabe: string; eintrag: Ortseintrag }[] = [];
  const sammle = (d: { ereignisse: Person["ereignisse"] }, personen: Person[]) => {
    if (nur && !personen.some((p) => nur.has(p.id))) return;
    for (const { ort, art, datum } of d.ereignisse) {
      if (!ort || !ortsschluessel(ort)) continue;
      const jahr = datum?.von?.j;
      if ((von !== undefined || bis !== undefined) && (jahr === undefined || jahr < (von ?? -Infinity) || jahr > (bis ?? Infinity))) continue;
      eintraege.push({ angabe: ort, eintrag: { art, personen, jahr } });
    }
  };
  for (const p of Object.values(baum.personen)) sammle(p, [p]);
  for (const f of Object.values(baum.familien)) sammle(f, partnerIds(f).flatMap((id) => baum.personen[id] ?? []));
  return fasseZusammen(baum, eintraege);
}

/** Einträge je Ort, die häufigsten zuerst. */
export function fasseZusammen(baum: Stammbaum, eintraege: { angabe: string; eintrag: Ortseintrag }[]): Kartenort[] {
  const orte = new Map<string, Kartenort>();
  for (const { angabe, eintrag } of eintraege) {
    const schluessel = ortsschluessel(angabe);
    let ort = orte.get(schluessel);
    if (!ort) orte.set(schluessel, (ort = { schluessel, name: suchtext(angabe), ort: baum.orte[schluessel], eintraege: [], schreibweisen: [{ schluessel, name: suchtext(angabe) }] }));
    ort.eintraege.push(eintrag);
  }
  const haeufig = (a: Kartenort, b: Kartenort) => b.eintraege.length - a.eintraege.length || a.name.localeCompare(b.name, "de");
  const stellen = new Map<string, Kartenort>();
  for (const o of [...orte.values()].sort(haeufig)) {
    const stelle = verortet(o) ? `${o.ort.lat} ${o.ort.lon}` : o.schluessel;
    const schon = stellen.get(stelle);
    if (!schon) stellen.set(stelle, o);
    else {
      schon.eintraege.push(...o.eintraege);
      schon.schreibweisen.push(...o.schreibweisen);
    }
  }
  for (const o of stellen.values()) o.eintraege.sort((a, b) => (a.jahr ?? Infinity) - (b.jahr ?? Infinity) || 0);
  return [...stellen.values()].sort(haeufig);
}

export const verortet = (o: Kartenort): o is Kartenort & { ort: { lat: number; lon: number } & Ort } =>
  o.ort?.lat !== undefined && o.ort.lon !== undefined;

/** Von Hand ohne Lage gespeichert heißt: Das ist kein Ort, nicht mehr danach fragen. */
export const uebersprungen = (o: Kartenort) => o.ort?.quelle === "hand" && !verortet(o);

export const heisst = (o: Kartenort, schluessel: string | undefined) => o.schreibweisen.some((s) => s.schluessel === schluessel);

/** Merkt Lagen oder vergisst sie bei `undefined`. Die Angaben bei den Personen bleiben, wie sie sind. */
export function setzeOrte(baum: Stammbaum, neue: Record<string, Ort | undefined>, zeit: string): Stammbaum {
  const orte = Object.entries({ ...baum.orte, ...neue }).filter((e): e is [string, Ort] => !!e[1]);
  return { ...baum, meta: { ...baum.meta, geaendert: zeit }, orte: Object.fromEntries(orte) };
}

/** Orte, die ähnlich heißen; verglichen wird der Teil vor dem ersten Beistrich. */
export function aehnlicheOrte(orte: Kartenort[], eingabe: string, hoechstens = 5): Kartenort[] {
  const woerter = (text: string) => vereinfache(text).split(" ").filter(Boolean);
  const gesucht = woerter(eingabe.split(",")[0]!);
  if (!gesucht.length) return [];
  return orte
    .flatMap((ort) => {
      const punkte = ort.schreibweisen.map(({ name }) => {
        const da = woerter(name);
        return gesucht.reduce((summe, g) => summe + Math.min(...da.map((w) => bewerteWort(g, w) ?? Infinity)), 0);
      });
      const beste = Math.min(...punkte);
      return beste < Infinity ? [{ ort, beste }] : [];
    })
    .sort((a, b) => a.beste - b.beste)
    .slice(0, hoechstens)
    .map((t) => t.ort);
}

/** Setzt den neuen Namen in eine Angabe ein. Hausnummern und unveränderte Teile bleiben stehen. */
export function berichtige(angabe: string, neu: string): string {
  const alte = suchtext(angabe).split(", ");
  const neue = suchtext(neu).split(", ");
  const nummern = (teil: string) => (teil.match(HAUSNUMMER) ?? []).join("");
  if (alte.length !== neue.length) {
    const [erster = "", ...rest] = angabe.split(TRENNER);
    return [neue[0]! + nummern(erster), ...neue.slice(1), ...rest.filter((t) => /^\d+$/.test(t))].join(", ");
  }
  return angabe
    .split(/(\s*[,/;]\s*)/)
    .map((teil) => {
      const i = alte.indexOf(suchtext(teil));
      return i < 0 || alte[i] === neue[i] ? teil : neue[i]! + nummern(teil);
    })
    .join("");
}

/** Jede Angabe, die unter diesem Schlüssel steht, mit den Personen, bei denen sie vorkommt. */
export function angabenVon(baum: Stammbaum, schluessel: string): { angabe: string; personen: Person[] }[] {
  const angaben = new Map<string, Set<Person>>();
  const sammle = (ereignisse: Ereignis[], personen: Person[]) => {
    for (const { ort } of ereignisse) {
      if (!ort || ortsschluessel(ort) !== schluessel) continue;
      if (!angaben.has(ort)) angaben.set(ort, new Set());
      personen.forEach((p) => angaben.get(ort)!.add(p));
    }
  };
  for (const p of Object.values(baum.personen)) sammle(p.ereignisse, [p]);
  for (const f of Object.values(baum.familien)) sammle(f.ereignisse, partnerIds(f).flatMap((id) => baum.personen[id] ?? []));
  return [...angaben].map(([angabe, personen]) => ({ angabe, personen: [...personen] }));
}

/** Bessert einen Tippfehler bei allen Personen und Familien aus. Die Lage zieht mit um. */
export function korrigiereSchreibweise(baum: Stammbaum, schluessel: string, neu: string, urheber: Urheber): Stammbaum {
  const berichtigt = <T extends Basis & { ereignisse: Ereignis[] }>(alle: Record<string, T>): Record<string, T> =>
    Object.fromEntries(
      Object.entries(alle).map(([id, d]) => {
        if (!d.ereignisse.some((e) => e.ort && ortsschluessel(e.ort) === schluessel)) return [id, d];
        const ereignisse = d.ereignisse.map((e) =>
          e.ort && ortsschluessel(e.ort) === schluessel ? { ...e, ort: berichtige(e.ort, neu) } : e,
        );
        return [id, { ...d, ereignisse, rev: d.rev + 1, geaendert: urheber.zeit, geaendertVon: urheber.von }];
      }),
    );
  const ziel = ortsschluessel(neu);
  const lage = baum.orte[ziel] ?? baum.orte[schluessel];
  return setzeOrte(
    { ...baum, personen: berichtigt(baum.personen), familien: berichtigt(baum.familien) },
    { [schluessel]: undefined, [ziel]: lage && { ...lage, name: suchtext(neu) } },
    urheber.zeit,
  );
}

const BEISPIELE = 3;

/** „Maria Muster (Geburt 1868), Karl Muster (Taufe) und 4 weitere“ */
export function wer(ort: Kartenort): string {
  const alle = ort.eintraege.flatMap(({ art, personen, jahr }) =>
    personen.map((p) => `${kurzName(p)} (${[EREIGNIS_NAMEN[art], jahr].filter(Boolean).join(" ")})`),
  );
  const rest = alle.length - BEISPIELE;
  return alle.slice(0, BEISPIELE).join(", ") + (rest > 0 ? ` und ${rest} weitere` : "");
}
