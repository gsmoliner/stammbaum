import { ereignis, partnerIds } from "@/model/abfragen";
import { aendereFamilie, neueId, speicherePerson, type Urheber } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { mitHeiratsnamen, mitScheidungsnamen, wahlNachHeirat, wahlNachScheidung, type NameBisher } from "@/model/namen";
import type { Ereignis, Familie, Person, Stammbaum } from "@/model/typen";

export type Paarstand = "verheiratet" | "geschieden" | "unverheiratet";
type Art = "heirat" | "scheidung";
const ARTEN = ["heirat", "scheidung"] as const;

/** Was sich zu einem Paar eintragen lässt, wie es in den Feldern steht. */
export interface Partnerschaft extends Record<Art, { datum: string; ort: string }> {
  /** Fehlt, solange nichts eingetragen und nichts gewählt ist. */
  stand?: Paarstand;
  /** Gewählter Name (`Namenswahl.wert`) nach der Heirat und nach der Scheidung, je Person. */
  nachHeirat: Record<string, string>;
  nachScheidung: Record<string, string>;
}

export function liesPartnerschaft(familie: Familie): Partnerschaft {
  const felder = (art: Art) => ({ datum: ereignis(familie, art)?.datum?.text ?? "", ort: ereignis(familie, art)?.ort ?? "" });
  const stand = ereignis(familie, "scheidung") ? "geschieden" : ereignis(familie, "heirat") ? "verheiratet" : undefined;
  return { ...(stand && { stand }), heirat: felder("heirat"), scheidung: felder("scheidung"), nachHeirat: {}, nachScheidung: {} };
}

/** Welche Ereignisse bei diesem Stand wegfielen; danach wird gefragt, bevor es geschieht. */
export function fielenWeg(familie: Familie, stand: Paarstand): Art[] {
  if (stand === "geschieden") return [];
  return ARTEN.filter((art) => (art === "scheidung" || stand === "unverheiratet") && ereignis(familie, art));
}

function neueEreignisse(familie: Familie, p: Partnerschaft): Ereignis[] {
  if (!p.stand) return familie.ereignisse;
  const weg = fielenWeg(familie, p.stand);
  const eigene = ARTEN.map((art) => ereignis(familie, art));
  const andere = familie.ereignisse.filter((e) => !eigene.includes(e) && !weg.some((art) => art === e.art));
  const paar = ARTEN.flatMap((art): Ereignis[] => {
    if (p.stand === "unverheiratet" || (art === "scheidung" && p.stand === "verheiratet")) return [];
    const vorher = ereignis(familie, art);
    const alt = vorher?.datum;
    const rest: Ereignis = { ...(vorher ?? { id: neueId("e"), art }) };
    delete rest.datum;
    delete rest.ort;
    const text = p[art].datum;
    const datum = alt && alt.text === text ? alt : leseDatum(text);
    const ort = p[art].ort.trim();
    // Auch ohne Datum und Ort eine Angabe: „verheiratet“ oder „geschieden, Näheres unbekannt“.
    const gilt = vorher || (art === "heirat" ? p.stand === "verheiratet" : true);
    return gilt || datum || ort ? [{ ...rest, ...(datum && { datum }), ...(ort && { ort }) }] : [];
  });
  return [...paar, ...andere];
}

/** Ob die Eingabe am Paar etwas ändert; „Nicht verheiratet“ ohne eingetragene Heirat tut es nicht. */
export function aendertEtwas(familie: Familie, p: Partnerschaft): boolean {
  if (!p.stand) return false;
  const vorher = liesPartnerschaft(familie);
  if (p.stand === "unverheiratet") return !!vorher.stand;
  if (p.stand !== vorher.stand || Object.values(p.nachHeirat).some(Boolean) || Object.values(p.nachScheidung).some(Boolean)) return true;
  return ARTEN.some((art) => (art === "heirat" || p.stand === "geschieden") && (p[art].datum.trim() !== vorher[art].datum || p[art].ort.trim() !== vorher[art].ort));
}

/** Nach dem Namen fragt die App nur, wenn die Heirat eben erst dazukommt: Bestehende Paare rührt sie nicht an. */
export function fragtNachHeiratsname(familie: Familie, p: Partnerschaft): boolean {
  const vorher = ereignis(familie, "heirat");
  if (vorher?.datum || vorher?.ort) return false;
  const angaben = !!(p.heirat.datum.trim() || p.heirat.ort.trim());
  return (p.stand === "verheiratet" && !vorher) || ((p.stand === "verheiratet" || p.stand === "geschieden") && angaben);
}

const nameNachHeirat = (familie: Familie, p: Partnerschaft, person: Person, partner: NameBisher) =>
  fragtNachHeiratsname(familie, p) ? wahlNachHeirat(person, partner).find((w) => w.wert === p.nachHeirat[person.id])?.name : undefined;

/** Wer mit der Heirat einen anderen Namen bekam, könnte ihn mit der Scheidung wieder abgelegt haben. */
export function wahlenNachScheidung(baum: Stammbaum, familie: Familie, p: Partnerschaft) {
  if (p.stand !== "geschieden" || ereignis(familie, "scheidung")) return [];
  const paar = partnerIds(familie).flatMap((id) => baum.personen[id] ?? []);
  return paar.flatMap((person, i) => {
    const partner = paar[1 - i];
    const name = partner && nameNachHeirat(familie, p, person, partner);
    const wahl = wahlNachScheidung(name ? mitHeiratsnamen(person, { id: "neu", name, anlass: "heirat" }) : person);
    return wahl.length ? [{ person, wahl }] : [];
  });
}

/** Trägt Heirat, Scheidung und die Namen danach ein. Ändert die Eingabe nichts, bleibt der Stammbaum derselbe. */
export function setzePartnerschaft(baum: Stammbaum, familieId: string, p: Partnerschaft, urheber: Urheber): Stammbaum {
  const familie = baum.familien[familieId];
  if (!familie || !aendertEtwas(familie, p)) return baum;
  const paar = partnerIds(familie).flatMap((id) => baum.personen[id] ?? []);
  const nachScheidung = wahlenNachScheidung(baum, familie, p);
  const [heiratsdatum, scheidungsdatum] = [leseDatum(p.heirat.datum), leseDatum(p.scheidung.datum)];
  const { notiz, kinderIds } = familie;
  const neu = aendereFamilie(baum, familieId, { ereignisse: neueEreignisse(familie, p), notiz, kinderIds, entfernt: [] }, urheber);
  return paar.reduce((stand, person, i) => {
    const alt = stand.personen[person.id]!;
    let mit = alt;
    const partner = paar[1 - i];
    const name = partner && nameNachHeirat(familie, p, person, partner);
    if (name) mit = mitHeiratsnamen(mit, { id: neueId("n"), name, anlass: "heirat", ...(heiratsdatum && { datum: heiratsdatum }) });
    const danach = nachScheidung.find((n) => n.person.id === person.id)?.wahl.find((w) => w.wert === p.nachScheidung[person.id])?.name;
    if (danach) mit = mitScheidungsnamen(mit, { id: neueId("n"), name: danach, anlass: "scheidung", ...(scheidungsdatum && { datum: scheidungsdatum }) });
    return mit === alt ? stand : speicherePerson(stand, mit, urheber);
  }, neu);
}

/** Für die Meldung nach dem Speichern. */
export function meldungZu(familie: Familie, p: Partnerschaft): string {
  if (p.stand === liesPartnerschaft(familie).stand) return "Gespeichert";
  return p.stand === "unverheiratet" ? "Heirat entfernt" : `Als ${p.stand} eingetragen`;
}
