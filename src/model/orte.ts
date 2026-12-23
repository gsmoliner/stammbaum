import { nachkommenIds, partnerIds, vorfahrenIds } from "@/model/abfragen";
import type { EreignisArt, Ort, Person, Stammbaum } from "@/model/typen";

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
    .split(/\s*[,/;]\s*/)
    .map((t) => t.replace(/\s+(Nr\.?\s*)?\d+\s?[a-z]?(?=\s|$)/gi, "").replace(/\s+/g, " ").trim())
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
}

export interface Ortsfilter {
  /** Nur diese Person mit ihren Vorfahren und Nachkommen. */
  personId?: string;
  von?: number;
  bis?: number;
}

/** Alle Orte mit dem, was dort geschah, die häufigsten zuerst. */
export function kartenorte(baum: Stammbaum, { personId, von, bis }: Ortsfilter = {}): Kartenort[] {
  const nur = personId ? new Set([personId, ...vorfahrenIds(baum, personId), ...nachkommenIds(baum, personId)]) : undefined;
  const orte = new Map<string, Kartenort>();
  const sammle = (d: { ereignisse: Person["ereignisse"] }, personen: Person[]) => {
    if (nur && !personen.some((p) => nur.has(p.id))) return;
    for (const { ort, art, datum } of d.ereignisse) {
      const schluessel = ort && ortsschluessel(ort);
      if (!schluessel) continue;
      const jahr = datum?.von?.j;
      if ((von !== undefined || bis !== undefined) && (jahr === undefined || jahr < (von ?? -Infinity) || jahr > (bis ?? Infinity))) continue;
      let eintrag = orte.get(schluessel);
      if (!eintrag) orte.set(schluessel, (eintrag = { schluessel, name: suchtext(ort), ort: baum.orte[schluessel], eintraege: [] }));
      eintrag.eintraege.push({ art, personen, jahr });
    }
  };
  for (const p of Object.values(baum.personen)) sammle(p, [p]);
  for (const f of Object.values(baum.familien)) sammle(f, partnerIds(f).flatMap((id) => baum.personen[id] ?? []));
  for (const o of orte.values()) o.eintraege.sort((a, b) => (a.jahr ?? Infinity) - (b.jahr ?? Infinity) || 0);
  return [...orte.values()].sort((a, b) => b.eintraege.length - a.eintraege.length || a.name.localeCompare(b.name, "de"));
}

export const verortet = (o: Kartenort): o is Kartenort & { ort: { lat: number; lon: number } & Ort } =>
  o.ort?.lat !== undefined && o.ort.lon !== undefined;
