import type { Stammbaum } from "@/model/typen";

/** So heißt der Stammbaum des Hauptnutzers, solange er keinen eigenen Titel vergibt. */
export const STANDARDTITEL = "Alois’ Ahnenbuch";
/** Vorgabe für jeden neuen Stammbaum. */
export const NEUER_TITEL = "Unser Ahnenbuch";
/** Bis 0.33 die Vorgabe. Bestehende Stammbäume zeigen dafür den neuen Titel, ohne dass ihre Daten geändert werden. */
const FRUEHER = "Unser Stammbaum";
/** Was später beginnt, gehört jemand anderem: Dort ist „Unser Stammbaum“ ein selbst gewählter Titel. */
const NEUE_AB = "2026-12-28";

export function titelVon({ meta: { titel, erstellt } }: Pick<Stammbaum, "meta">): string {
  // Im Auszug für Gäste fehlt der Tag; dort steht schon der richtige Titel.
  const bestehend = !!erstellt && erstellt < NEUE_AB;
  if (!titel) return bestehend ? STANDARDTITEL : NEUER_TITEL;
  return bestehend && titel === FRUEHER ? STANDARDTITEL : titel;
}
