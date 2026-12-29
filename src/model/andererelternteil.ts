import { kinderVon, kurzName, partnerIn } from "@/model/abfragen";
import type { Heiratsantwort } from "@/model/heirat";
import type { Familie, Geschlecht, Person, Stammbaum } from "@/model/typen";

export const JEMAND_ANDERER = "jemand";

export interface AndererWert {
  /** Kennung der Familie oder `JEMAND_ANDERER`; fehlt, solange bei mehreren Partnern noch nichts gewählt ist. */
  wahl?: string;
  /** Schon eingetragene Person; sonst gelten die Namen. Ohne beides bleibt der andere Elternteil offen. */
  person?: Person;
  vorname: string;
  nachname: string;
  heirat: Heiratsantwort;
}

/** „Mutter“, wenn das Kind beim Vater eingetragen wird, und umgekehrt. */
export const andererWort = (g: Geschlecht) =>
  g === "m" ? { wer: "Die Mutter", vorname: "Vorname der Mutter", nachname: "Nachname der Mutter" }
  : g === "w" ? { wer: "Den Vater", vorname: "Vorname des Vaters", nachname: "Nachname des Vaters" }
  : { wer: "Den anderen Elternteil", vorname: "Vorname des anderen Elternteils", nachname: "Nachname des anderen Elternteils" };
export const anderesGeschlecht = (g: Geschlecht): Geschlecht => (g === "m" ? "w" : g === "w" ? "m" : "u");

/** Mit nur einem Partner ist der vorgewählt; bei mehreren träfe eine Vorauswahl zu oft den Falschen. */
export function anfangswert(familien: Familie[], familieId?: string): AndererWert {
  const wahl = familieId === "" ? JEMAND_ANDERER : (familieId ?? (familien.length === 1 ? familien[0]!.id : undefined));
  return { ...(wahl && { wahl }), vorname: "", nachname: "", heirat: { verheiratet: "nein" } };
}

export const familienname = (baum: Stammbaum, familie: Familie, person: Person): string => {
  const partner = partnerIn(baum, familie, person);
  if (partner) return kurzName(partner);
  const kinder = kinderVon(baum, familie).map((k) => k.vorname || kurzName(k));
  return `Noch nicht eingetragen${kinder.length ? `, wie bei ${kinder.join(" und ")}` : ""}`;
};
