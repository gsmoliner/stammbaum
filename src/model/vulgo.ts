import type { Urheber } from "@/model/bearbeiten";
import { speicherePerson } from "@/model/bearbeiten";
import type { Person, Stammbaum, VerlaufEintrag } from "@/model/typen";
import { protokolliere } from "@/model/verlauf";

/** Text im Änderungsverlauf; daran findet die Liste der Umstellung ihren Eintrag wieder. */
export const VULGO_TEXT = "Vulgonamen in ein eigenes Feld übernommen";

/** „Muster vlg. Hofbauer“ → Muster und Hofbauer. Steht noch anderes dabei, bleibt der Name, wie er ist. */
export function trenneVulgo(nachname: string): { nachname: string; vulgoname: string } | undefined {
  const [, vor, hof] = /^(.*?)[\s,(]*\b(?:vlg|vulgo)\b\.?\s*(\p{L}[^()]*)\)?$/iu.exec(nachname.trim()) ?? [];
  const vulgoname = hof?.trim();
  if (!vulgoname || /[\d,/]|\b(vlg|vulgo|geb|verh|verw|gen|genannt)\b/i.test(vulgoname)) return undefined;
  return { nachname: vor!.trim(), vulgoname };
}

/**
 * Holt die Hofnamen aus den Nachnamen. Beim Umstellen muss auf jedem Gerät genau dasselbe herauskommen, daher stammt auch
 * die Zeit im Verlauf aus den Daten und nicht von der Uhr.
 */
export function uebernimmVulgonamen(baum: Stammbaum): Stammbaum {
  const neu = Object.values(baum.personen).flatMap((p) => {
    const teile = p.vulgoname ? undefined : trenneVulgo(p.nachname);
    return teile ? [[p.id, { ...p, ...teile }] as const] : [];
  });
  if (!neu.length) return baum;
  const zeit = [baum.meta.geaendert, baum.verlauf.at(-1)?.zeit ?? ""].sort().at(-1)!;
  return protokolliere(baum, { ...baum, personen: { ...baum.personen, ...Object.fromEntries(neu) } }, { von: "lokal", zeit }, VULGO_TEXT);
}

export interface Uebernahme {
  person: Person;
  /** Nachname, wie er vorher dastand. */
  vorher: string;
  stand: "uebernommen" | "zurueckgenommen" | "geaendert";
}

const letzte = (verlauf: VerlaufEintrag[]) => verlauf.findLast((e) => e.text === VULGO_TEXT);

/** Was die Umstellung geändert hat; `zeit` unterscheidet sie von einer späteren, etwa nach neuem Einlesen. */
export function vulgoUebernahmen(baum: Stammbaum): { zeit: string; liste: Uebernahme[] } {
  const eintrag = letzte(baum.verlauf);
  const liste = Object.entries(eintrag?.zurueck?.personen ?? {}).flatMap(([id, felder]): Uebernahme[] => {
    const person = baum.personen[id];
    const vorher = felder?.nachname;
    if (!person || typeof vorher !== "string") return [];
    const teile = trenneVulgo(vorher);
    const unveraendert = person.nachname === teile?.nachname && person.vulgoname === teile.vulgoname;
    return [{ person, vorher, stand: unveraendert ? "uebernommen" : person.nachname === vorher && !person.vulgoname ? "zurueckgenommen" : "geaendert" }];
  });
  const vergleiche = new Intl.Collator("de").compare;
  return { zeit: eintrag?.zeit ?? "", liste: liste.sort((a, b) => vergleiche(a.vorher, b.vorher) || vergleiche(a.person.vorname, b.person.vorname)) };
}

export function nimmVulgoZurueck(baum: Stammbaum, { person, vorher }: Uebernahme, urheber: Urheber): Stammbaum {
  const jetzt = baum.personen[person.id];
  return jetzt ? speicherePerson(baum, { ...jetzt, nachname: vorher, vulgoname: undefined }, urheber) : baum;
}

/** Wer „vlg.“ mittippt, soll es nicht doppelt lesen. */
export const ohneVlg = (eingabe: string) => eingabe.replace(/^\s*(vlg|vulgo)\b\.?\s*/i, "").trim();

/** Hofnamen mit Anzahl, alphabetisch. */
export function vulgonamen(personen: Person[]): { name: string; anzahl: number }[] {
  const zahl = new Map<string, number>();
  for (const { vulgoname } of personen) if (vulgoname) zahl.set(vulgoname, (zahl.get(vulgoname) ?? 0) + 1);
  return [...zahl].map(([name, anzahl]) => ({ name, anzahl })).sort((a, b) => a.name.localeCompare(b.name, "de"));
}
