import type { Stammbaum } from "@/model/typen";

/** So heißt ein Stammbaum, solange niemand einen eigenen Titel vergibt. */
export const STANDARDTITEL = "Alois’ Ahnenbuch";
/** Bis 0.33 die Vorgabe. Bestehende Stammbäume zeigen dafür den neuen Titel, ohne dass ihre Daten geändert werden. */
const FRUEHER = "Unser Stammbaum";

export const titelVon = ({ meta }: Pick<Stammbaum, "meta">) => (meta.titel === FRUEHER || !meta.titel ? STANDARDTITEL : meta.titel);
