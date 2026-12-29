import { ereignis, istUnverheiratet, partnerIds } from "@/model/abfragen";
import { aendereFamilie, neueId, speicherePerson, type Urheber } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { ehenameZu, fragenNachHeirat, gewaehlterName, gleichesDatum, namenDavor } from "@/model/ehename";
import { mitScheidungsnamen, wahlNachScheidung } from "@/model/namen";
import type { Ereignis, Familie, Namensaenderung, Person, Stammbaum } from "@/model/typen";

export type Paarstand = "verheiratet" | "geschieden" | "unverheiratet";
type Art = "heirat" | "scheidung";
const ARTEN = ["heirat", "scheidung"] as const;

/** Was sich zu einem Paar eintragen lässt, wie es in den Feldern steht. */
export interface Partnerschaft extends Record<Art, { datum: string; ort: string }> {
  /** Fehlt, solange nichts eingetragen und nichts gewählt ist. */
  stand?: Paarstand;
  /** Gewählter Name (`Namenswahl.wert` oder selbst getippt) nach der Heirat und nach der Scheidung, je Person. */
  nachHeirat: Record<string, string>;
  nachScheidung: Record<string, string>;
  /** Mit der Heirat verschwinden auch die Namen danach. */
  ehenamenWeg?: boolean;
}

export function liesPartnerschaft(baum: Stammbaum, familie: Familie): Partnerschaft {
  const felder = (art: Art) => ({ datum: ereignis(familie, art)?.datum?.text ?? "", ort: ereignis(familie, art)?.ort ?? "" });
  const stand = ereignis(familie, "scheidung") ? "geschieden" : ereignis(familie, "heirat") ? "verheiratet" : istUnverheiratet(familie) ? "unverheiratet" : undefined;
  return { ...(stand && { stand }), heirat: felder("heirat"), scheidung: felder("scheidung"), nachHeirat: namenswahl(baum, familie), nachScheidung: {} };
}

const namenswahl = (baum: Stammbaum, familie: Familie) => Object.fromEntries(fragenNachHeirat(baum, familie).flatMap(({ person, bisher }) => (bisher ? [[person.id, bisher]] : [])));

/** Namen, die niemand angefasst hat, bleiben beim Speichern außen vor: Sie können inzwischen anderswo geändert sein. */
export const nurGeaenderteNamen = (anfang: Partnerschaft, p: Partnerschaft): Partnerschaft => ({
  ...p, nachHeirat: Object.fromEntries(Object.entries(p.nachHeirat).filter(([id, wert]) => wert !== anfang.nachHeirat[id])),
});

const STUFE: Record<Paarstand, number> = { unverheiratet: 0, verheiratet: 1, geschieden: 2 };

/**
 * Angefangenes im Formular und ein inzwischen gespeicherter Stand, Feld für Feld. Haben beide dasselbe Feld geändert, gilt
 * nach eigenem Speichern (`eigenes`) das Gespeicherte, denn es kam später; sonst das Getippte.
 */
export function zieheNachPaar(form: Partnerschaft, anfang: Partnerschaft, neu: Partnerschaft, eigenes: boolean): Partnerschaft {
  const nimm = <T>(meins: T, vorher: T, jetzt: T): T => (meins === vorher || (eigenes && jetzt !== vorher) ? jetzt : meins);
  const jeFeld = <T extends object>(meins: T, vorher: T, jetzt: T): T =>
    Object.fromEntries([...new Set([...Object.keys(meins), ...Object.keys(jetzt)])].flatMap((k) => {
      const wert = nimm(meins[k as keyof T], vorher[k as keyof T], jetzt[k as keyof T]);
      return wert === undefined ? [] : [[k, wert]];
    })) as T;
  const gespeichert = JSON.stringify(neu) !== JSON.stringify(anfang);
  let stand = nimm(form.stand, anfang.stand, neu.stand);
  // Ein noch nicht gespeichertes „Nicht verheiratet“ löschte sonst, was eben erst zur Hochzeit gespeichert wurde.
  if (eigenes && gespeichert && neu.stand && stand && STUFE[stand] < STUFE[neu.stand]) stand = neu.stand;
  return {
    ...(stand && { stand }),
    heirat: jeFeld(form.heirat, anfang.heirat, neu.heirat),
    scheidung: jeFeld(form.scheidung, anfang.scheidung, neu.scheidung),
    nachHeirat: jeFeld(form.nachHeirat, anfang.nachHeirat, neu.nachHeirat),
    nachScheidung: jeFeld(form.nachScheidung, anfang.nachScheidung, neu.nachScheidung),
    ...(form.ehenamenWeg && stand === "unverheiratet" && { ehenamenWeg: true }),
  };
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

/** Ob die Eingabe etwas ändert; „Wie bisher“ ohne anderen Namen tut es nicht. */
export function aendertEtwas(baum: Stammbaum, familie: Familie, p: Partnerschaft): boolean {
  if (!p.stand) return false;
  const vorher = liesPartnerschaft(baum, familie);
  if (p.stand === "unverheiratet") return p.stand !== vorher.stand;
  if (p.stand !== vorher.stand || Object.values(p.nachScheidung).some(Boolean)) return true;
  if (ARTEN.some((art) => (art === "heirat" || p.stand === "geschieden") && (p[art].datum.trim() !== vorher[art].datum || p[art].ort.trim() !== vorher[art].ort))) return true;
  return paarVon(baum, familie).some((person) => mitEhename(baum, familie, p, person) !== person);
}

const paarVon = (baum: Stammbaum, familie: Familie) => partnerIds(familie).flatMap((id) => baum.personen[id] ?? []);

/** Wer durch diese Heirat einen Namen eingetragen hat; danach fragt die App, bevor die Heirat verschwindet. */
export const ehenamenVon = (baum: Stammbaum, familie: Familie) =>
  paarVon(baum, familie).flatMap((person) => {
    const name = ehenameZu(baum, familie, person)?.name;
    return name ? [{ person, name }] : [];
  });

const mitNamen = (person: Person, namen: Namensaenderung[]): Person => ({ ...person, namen: namen.length ? namen : undefined });

/** Die Person mit dem Namen nach dieser Heirat. Bleibt alles, wie es war, ist es dieselbe. */
function mitEhename(baum: Stammbaum, familie: Familie, p: Partnerschaft, person: Person): Person {
  const alle = person.namen ?? [];
  const alt = ehenameZu(baum, familie, person);
  if (p.stand === "unverheiratet") {
    if (!p.ehenamenWeg || !alt) return person;
    // Der Name nach der Scheidung ergibt ohne die Heirat keinen Sinn.
    const scheidung = ereignis(familie, "scheidung");
    const danach = scheidung && alle.find((n, i) => i > alle.indexOf(alt) && n.anlass === "scheidung" && (scheidung.datum ? gleichesDatum(n.datum, scheidung.datum) : !n.datum));
    return mitNamen(person, alle.filter((n) => n !== alt && n !== danach));
  }
  const frage = fragenNachHeirat(baum, familie, leseDatum(p.heirat.datum)).find((f) => f.person.id === person.id);
  if (!p.stand || !frage) return person;
  const vorher = ereignis(familie, "heirat")?.datum;
  const datum = vorher && vorher.text === p.heirat.datum ? vorher : leseDatum(p.heirat.datum);
  const wert = p.nachHeirat[person.id];
  const name = gewaehlterName(frage.wahl, wert);
  // „Anderer Name“ ohne Namen ist noch keine Antwort.
  const gewaehlt = !!wert && wert !== frage.bisher && (!!name || frage.wahl.some((w) => w.wert === wert));
  if (alt) {
    if (gewaehlt && !name) return mitNamen(person, alle.filter((n) => n !== alt));
    const neuesDatum = p.heirat.datum.trim() !== (vorher?.text ?? "");
    // Ein eigenes, abweichendes Datum beim Namen hat jemand bewusst eingetragen.
    const zieht = (neuesDatum || gewaehlt) && (!alt.datum || gleichesDatum(alt.datum, vorher));
    const neu: Namensaenderung = { ...alt, ...(gewaehlt && name && { name }) };
    if (zieht) {
      delete neu.datum;
      if (datum) neu.datum = datum;
    }
    return neu.name === alt.name && neu.datum?.text === alt.datum?.text ? person : mitNamen(person, alle.map((n) => (n === alt ? neu : n)));
  }
  if (!gewaehlt || !name) return person;
  const schonDa = alle.find((n) => n.anlass === "heirat" && n.name === name && !n.datum);
  if (schonDa) return datum ? mitNamen(person, alle.map((n) => (n === schonDa ? { ...n, datum } : n))) : person;
  // Vor alles, was erst später kam, sonst gälte bei fehlenden Daten der falsche Name als der heutige.
  const davor = namenDavor(baum, familie, person, datum);
  return mitNamen(person, [...davor, { id: neueId("n"), name, anlass: "heirat", ...(datum && { datum }) }, ...alle.filter((n) => !davor.includes(n))]);
}

/** Wer mit der Heirat einen anderen Namen bekam, könnte ihn mit der Scheidung wieder abgelegt haben. */
export function wahlenNachScheidung(baum: Stammbaum, familie: Familie, p: Partnerschaft) {
  if (p.stand !== "geschieden" || ereignis(familie, "scheidung")) return [];
  return paarVon(baum, familie).flatMap((person) => {
    const wahl = wahlNachScheidung(mitEhename(baum, familie, p, person));
    return wahl.length ? [{ person, wahl }] : [];
  });
}

/** Trägt Heirat, Scheidung und die Namen danach ein. Ändert die Eingabe nichts, bleibt der Stammbaum derselbe. */
export function setzePartnerschaft(baum: Stammbaum, familieId: string, p: Partnerschaft, urheber: Urheber): Stammbaum {
  const familie = baum.familien[familieId];
  if (!familie || !aendertEtwas(baum, familie, p)) return baum;
  const paar = paarVon(baum, familie);
  const nachScheidung = wahlenNachScheidung(baum, familie, p);
  const scheidungsdatum = leseDatum(p.scheidung.datum);
  const { notiz, kinderIds } = familie;
  const neu = aendereFamilie(baum, familieId, { ereignisse: neueEreignisse(familie, p), notiz, kinderIds, entfernt: [], ...(p.stand === "unverheiratet" && { unverheiratet: true }) }, urheber);
  return paar.reduce((stand, person) => {
    let mit = mitEhename(baum, familie, p, person);
    const danach = gewaehlterName(nachScheidung.find((n) => n.person.id === person.id)?.wahl ?? [], p.nachScheidung[person.id]);
    if (danach) mit = mitScheidungsnamen(mit, { id: neueId("n"), name: danach, anlass: "scheidung", ...(scheidungsdatum && { datum: scheidungsdatum }) });
    return mit === person ? stand : speicherePerson(stand, mit, urheber);
  }, neu);
}

/** Für die Meldung nach dem Speichern. */
export function meldungZu(baum: Stammbaum, familie: Familie, p: Partnerschaft): string {
  const vorher = liesPartnerschaft(baum, familie).stand;
  if (p.stand === vorher) return "Gespeichert";
  if (p.stand === "unverheiratet") return vorher ? "Hochzeit entfernt" : "Als nicht verheiratet eingetragen";
  return `Als ${p.stand} eingetragen`;
}
