import { neueId } from "@/model/bearbeiten";
import type { Frage, Stammbaum } from "@/model/typen";

const mit = (baum: Stammbaum, fragen: Frage[], zeit: string): Stammbaum => ({ ...baum, meta: { ...baum.meta, geaendert: zeit }, fragen });

export const stelleFrage = (baum: Stammbaum, text: string, personId: string | undefined, zeit: string): Stammbaum =>
  mit(baum, [...(baum.fragen ?? []), { id: neueId("q"), text, ...(personId && { personId }) }], zeit);

/** Erledigte bleiben aufgehoben, damit nichts verloren geht. */
export const hakeFrageAb = (baum: Stammbaum, id: string, erledigt: boolean, zeit: string): Stammbaum =>
  mit(baum, (baum.fragen ?? []).map((f) => (f.id === id ? { id: f.id, text: f.text, ...(f.personId && { personId: f.personId }), ...(erledigt && { erledigt }) } : f)), zeit);
