import { createContext, useContext } from "react";
import type { Urheber } from "@/model/bearbeiten";
import type { Stammbaum } from "@/model/typen";

export interface Stand {
  baum: Stammbaum;
  /** Text der letzten Änderung, solange sie sich rückgängig machen lässt. */
  letzteAenderung?: string;
  aendere: (text: string, wandle: (baum: Stammbaum, urheber: Urheber) => Stammbaum) => void;
  rueckgaengig: () => void;
  /** Zuletzt angesehene Personen, neueste zuerst. */
  zuletzt: string[];
  merkeAngesehen: (personId: string) => void;
}

export const StandKontext = createContext<Stand | null>(null);

export function useStand(): Stand {
  const stand = useContext(StandKontext);
  if (!stand) throw new Error("StandAnbieter fehlt");
  return stand;
}
