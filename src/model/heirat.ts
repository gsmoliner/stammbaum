import { ereignis, familienVon, partnerIds, partnerIn } from "@/model/abfragen";
import { aendereFamilie, neueId, speicherePerson, type Urheber } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { mitHeiratsnamen, wahlNachHeirat } from "@/model/namen";
import type { Ereignis, Familie, Person, Stammbaum } from "@/model/typen";

/** Antwort auf „Verheiratet?“, die beim Eintragen des zweiten Partners gleich mitkommt. */
export interface Heiratsantwort {
  /** Fehlt, solange niemand geantwortet hat; dann bleibt es wie bei „Nein“ bei „keine Heirat eingetragen“. */
  verheiratet?: "ja" | "nein" | "unbekannt";
  datum?: string;
  ort?: string;
  /** Gewählter Name danach (`Namenswahl.wert`), in der Reihenfolge des Paares. */
  danach?: [string?, string?];
}

/** Die Familie des Paares, solange dort weder Heirat noch Scheidung steht; sonst gibt es nichts zu fragen. */
export function paarOhneHeirat(baum: Stammbaum, eineId: string, andereId: string): Familie | undefined {
  const person = baum.personen[eineId];
  const gemeinsame = person ? familienVon(baum, person).filter((f) => partnerIds(f).includes(andereId)) : [];
  return gemeinsame.some((f) => ereignis(f, "heirat") || ereignis(f, "scheidung")) ? undefined : gemeinsame.at(-1);
}

/** Trägt die Heirat ein, mit oder ohne Näheres. Eine schon eingetragene bleibt, wie sie ist. */
export function trageHeiratEin(baum: Stammbaum, familieId: string, urheber: Urheber, { datum, ort }: Pick<Heiratsantwort, "datum" | "ort"> = {}): Stammbaum {
  const familie = baum.familien[familieId];
  if (!familie || ereignis(familie, "heirat")) return baum;
  const { kinderIds, notiz } = familie;
  const wann = leseDatum(datum ?? "");
  const wo = ort?.trim();
  const heirat: Ereignis = { id: neueId("e"), art: "heirat", ...(wann && { datum: wann }), ...(wo && { ort: wo }) };
  return aendereFamilie(baum, familieId, { ereignisse: [heirat, ...familie.ereignisse], notiz, kinderIds, entfernt: [] }, urheber);
}

/** Übernimmt die Antwort für ein Paar, das schon im Stammbaum steht: Heirat und die Namen danach. */
export function uebernimmAntwort(baum: Stammbaum, eineId: string, andereId: string, antwort: Heiratsantwort, urheber: Urheber): Stammbaum {
  const familie = antwort.verheiratet === "ja" ? paarOhneHeirat(baum, eineId, andereId) : undefined;
  if (!familie) return baum;
  const paar = [baum.personen[eineId]!, baum.personen[andereId]!] as const;
  const datum = leseDatum(antwort.datum ?? "");
  return paar.reduce((stand, person, i) => {
    const name = wahlNachHeirat(person, paar[1 - i]!).find((w) => w.wert === antwort.danach?.[i])?.name;
    const jetzt = stand.personen[person.id]!;
    const mit = name ? mitHeiratsnamen(jetzt, { id: neueId("n"), name, anlass: "heirat", ...(datum && { datum }) }) : jetzt;
    return mit === jetzt ? stand : speicherePerson(stand, mit, urheber);
  }, trageHeiratEin(baum, familie.id, urheber, antwort));
}

export interface Hochzeitswahl {
  familieId: string;
  partner: Person;
}

/** Zu welchen Partnern ein Name durch Heirat gehören könnte, bei denen noch keine Hochzeit steht. */
export function offeneHochzeiten(baum: Stammbaum, person: Person): { offen: Hochzeitswahl[]; eindeutig: boolean } {
  const alle = familienVon(baum, person).flatMap((f) => {
    const partner = partnerIn(baum, f, person);
    return partner ? [{ familieId: f.id, partner }] : [];
  });
  const offen = alle.filter(({ familieId, partner }) => paarOhneHeirat(baum, person.id, partner.id)?.id === familieId);
  // Bei mehreren Partnern könnte der Name auch aus einer anderen, schon eingetragenen Ehe stammen.
  return { offen, eindeutig: alle.length === 1 && offen.length === 1 };
}
