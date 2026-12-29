import { ereignis, familienVon, partnerIds } from "@/model/abfragen";
import { aendereFamilie, neueId, speicherePerson, type Urheber } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { gewaehlterName } from "@/model/ehename";
import { NAME_BLIEB, type Ehe, type Personenantwort } from "@/model/ergaenzung";
import { mitHeiratsnamen, wahlNachHeirat, type NameBisher } from "@/model/namen";
import type { Ereignis, Familie, Person, Stammbaum } from "@/model/typen";

/** Antwort auf „Verheiratet?“, die beim Eintragen des zweiten Partners gleich mitkommt. */
export interface Heiratsantwort {
  /** Fehlt, solange niemand geantwortet hat; dann bleibt es wie bei „Weiß ich nicht“ bei „keine Heirat eingetragen“. */
  verheiratet?: "ja" | "nein" | "unbekannt";
  datum?: string;
  ort?: string;
  /** Gewählter Name danach (`Namenswahl.wert` oder selbst getippt), in der Reihenfolge des Paares. */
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

/** Übernimmt die Antwort für ein Paar, das schon im Stammbaum steht: Heirat und die Namen danach, oder „nicht verheiratet“. */
export function uebernimmAntwort(baum: Stammbaum, eineId: string, andereId: string, antwort: Heiratsantwort, urheber: Urheber): Stammbaum {
  const familie = antwort.verheiratet === "ja" || antwort.verheiratet === "nein" ? paarOhneHeirat(baum, eineId, andereId) : undefined;
  if (!familie) return baum;
  if (antwort.verheiratet === "nein") {
    const { ereignisse, notiz, kinderIds } = familie;
    return aendereFamilie(baum, familie.id, { ereignisse, notiz, kinderIds, entfernt: [], unverheiratet: true }, urheber);
  }
  const paar = [baum.personen[eineId]!, baum.personen[andereId]!] as const;
  const datum = leseDatum(antwort.datum ?? "");
  return paar.reduce((stand, person, i) => {
    const name = gewaehlterName(wahlNachHeirat(person, paar[1 - i]!), antwort.danach?.[i]);
    const jetzt = stand.personen[person.id]!;
    const mit = name ? mitHeiratsnamen(jetzt, { id: neueId("n"), name, anlass: "heirat", ...(datum && { datum }) }) : jetzt;
    return mit === jetzt ? stand : speicherePerson(stand, mit, urheber);
  }, trageHeiratEin(baum, familie.id, urheber, antwort));
}

/** Mit wem jemand Neues ein Paar bildet: als Partner mit der Person selbst, als Elternteil mit dem anderen. Leer, wenn es nichts zu fragen gibt. */
export function zweiterPartner(baum: Stammbaum, person: Person, art: string, weitere?: boolean): Person | undefined {
  if (art === "partner") return person;
  if (art !== "vater" && art !== "mutter") return undefined;
  const familie = baum.familien[(weitere ? person.weitereElternFamilieId : person.elternFamilieId) ?? ""];
  if (!familie || ereignis(familie, "heirat") || ereignis(familie, "scheidung")) return undefined;
  const [einziger, ...rest] = partnerIds(familie);
  return einziger && !rest.length ? baum.personen[einziger] : undefined;
}

/** Die ganze Antwort, wie sie Gäste schicken; leer, wenn es nichts zu melden gibt. */
export function heiratZumSchicken(andere: Person, neu: NameBisher, antwort: Heiratsantwort): Pick<Personenantwort, "nichtVerheiratet"> & Partial<Pick<Personenantwort, "ehen">> | undefined {
  if (antwort.verheiratet === "nein") return { nichtVerheiratet: { vorname: andere.vorname, nachname: andere.nachname } };
  const hochzeit = hochzeitZumSchicken(andere, neu, antwort);
  return hochzeit && { ehen: [hochzeit] };
}

/** Die Antwort als Hochzeit, wie sie Gäste schicken: aus Sicht der neuen Person, `andere` ist schon da. */
export function hochzeitZumSchicken(andere: Person, neu: NameBisher, { verheiratet, datum = "", ort = "", danach = [] }: Heiratsantwort): Ehe | undefined {
  if (verheiratet !== "ja") return undefined;
  const name = (p: NameBisher, partner: NameBisher, wert?: string) => (wert === "gleich" ? NAME_BLIEB : gewaehlterName(wahlNachHeirat(p, partner), wert));
  const [partnerDanach, nameDanach] = [name(andere, neu, danach[0]), name(neu, andere, danach[1])];
  return {
    vorname: andere.vorname, nachname: andere.nachname, geschlecht: andere.geschlecht, datum: datum.trim(), ort: ort.trim(),
    ...(nameDanach && { nameDanach }), ...(partnerDanach && { partnerDanach }),
  };
}
