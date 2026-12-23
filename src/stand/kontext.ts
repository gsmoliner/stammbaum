import { createContext, useContext } from "react";
import type { Hinweis } from "@/gedcom/import";
import type { Urheber } from "@/model/bearbeiten";
import type { Stammbaum } from "@/model/typen";
import type { Speicherstand } from "@/speicher/schreiber";

export interface Stand {
  baum: Stammbaum;
  /** Text der letzten Änderung, solange sie sich rückgängig machen lässt. */
  letzteAenderung?: string;
  aendere: (text: string, wandle: (baum: Stammbaum, urheber: Urheber) => Stammbaum) => void;
  /** Tauscht den ganzen Stammbaum samt Prüfliste, etwa nach dem Einlesen. */
  ersetze: (text: string, baum: Stammbaum, hinweise: Hinweis[]) => void;
  rueckgaengig: () => void;
  urheber: () => Urheber;
  /** Offene Punkte aus dem Einlesen. */
  hinweise: Hinweis[];
  hakeAb: (hinweis: Hinweis) => void;
  /** Zuletzt angesehene Personen, neueste zuerst. */
  zuletzt: string[];
  merkeAngesehen: (personId: string) => void;
  /** Erfundene Familie zum Ausprobieren; nichts davon wird gespeichert. */
  beispiel: boolean;
  /** Zwischen Beispiel und eigenem Stammbaum wechseln. */
  wechsle: () => void;
  speicherstand: Speicherstand;
  speichereNochmal: () => void;
}

export const StandKontext = createContext<Stand | null>(null);

export function useStand(): Stand {
  const stand = useContext(StandKontext);
  if (!stand) throw new Error("StandAnbieter fehlt");
  return stand;
}
