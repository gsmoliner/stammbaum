import { ereignis, istUnverheiratet, partnerIn, partnerschaftenVon } from "@/model/abfragen";
import { aendereFamilie, verknuepfe, type Urheber } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { ehenameZu } from "@/model/ehename";
import { trageHeiratEin } from "@/model/heirat";
import type { Ereignis, Person, Stammbaum } from "@/model/typen";

/** Antworten auf „Heirat mit wem?“ neben den eingetragenen Partnern. */
export const JEMAND_ANDERES = "anders";
export const WEISS_NICHT = "unbekannt";
/** Davor, dahinter die Kennung: jemand aus dem Stammbaum, der noch kein Partner ist. */
export const PERSON = "person:";
/** Davor, dahinter der Name: jemand, der erst einzutragen ist. */
export const NEUE_PERSON = "neu:";
/** Davor, dahinter der Text: Getipptes, zu dem noch niemand ausgewählt ist. */
export const GETIPPT = "getippt:";

/** „Maria Anna Huber“: Das letzte Wort ist der Nachname, ein einzelnes der Vorname. */
export function teileName(name: string): { vorname: string; nachname: string } {
  const woerter = name.trim().split(/\s+/);
  const nachname = woerter.length > 1 ? woerter.pop()! : "";
  return { vorname: woerter.join(" "), nachname };
}

export interface Heiratspartner {
  familieId: string;
  partner: Person;
  /** Fehlt, solange keine Hochzeit eingetragen ist. */
  heirat?: Ereignis;
  /** Ausdrücklich „nicht verheiratet“; wird nicht vorgeschlagen, lässt sich aber wählen. */
  unverheiratet: boolean;
}

/** Zu wem ein Name durch Heirat gehören kann, die früheste Partnerschaft zuerst. */
export const heiratspartner = (baum: Stammbaum, person: Person): Heiratspartner[] =>
  partnerschaftenVon(baum, person).flatMap((f) => {
    const partner = partnerIn(baum, f, person);
    const heirat = ereignis(f, "heirat");
    return partner ? [{ familieId: f.id, partner, ...(heirat && { heirat }), unverheiratet: istUnverheiratet(f) }] : [];
  });

/** Bei welcher eingetragenen Hochzeit ein schon gespeicherter Name steht. */
export const heiratZumNamen = (baum: Stammbaum, person: Person, nameId: string): string | undefined =>
  heiratspartner(baum, person).find((h) => h.heirat && ehenameZu(baum, baum.familien[h.familieId]!, person)?.id === nameId)?.familieId;

/** Trägt zu einem Namen die Hochzeit ein. Steht sie schon da, kommt nur ein fehlendes Datum dazu. */
export function trageNamensheiratEin(baum: Stammbaum, familieId: string, datumText: string, urheber: Urheber): Stammbaum {
  const familie = baum.familien[familieId];
  const heirat = familie && ereignis(familie, "heirat");
  if (!heirat) return trageHeiratEin(baum, familieId, urheber, { datum: datumText });
  const datum = leseDatum(datumText);
  if (heirat.datum || !datum) return baum;
  const { notiz, kinderIds, ereignisse } = familie;
  return aendereFamilie(baum, familieId, { ereignisse: ereignisse.map((e) => (e === heirat ? { ...e, datum } : e)), notiz, kinderIds, entfernt: [] }, urheber);
}

/** Dasselbe mit jemandem aus dem Stammbaum; wer noch kein Partner ist, wird es damit. */
export function trageHeiratMitPersonEin(baum: Stammbaum, personId: string, partnerId: string, datumText: string, urheber: Urheber): Stammbaum {
  const [person, partner] = [baum.personen[personId], baum.personen[partnerId]];
  if (!person || !partner || person === partner) return baum;
  const familieVon = (b: Stammbaum) => heiratspartner(b, b.personen[personId]!).find((h) => h.partner.id === partnerId)?.familieId;
  const mitPaar = familieVon(baum) ? baum : verknuepfe(baum, personId, partner, "partner", urheber);
  return trageNamensheiratEin(mitPaar, familieVon(mitPaar)!, datumText, urheber);
}
