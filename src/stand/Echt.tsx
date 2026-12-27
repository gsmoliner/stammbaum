import type { ReactNode } from "react";
import { StandKontext, useStand } from "@/stand/kontext";

/** Für Fenster, die den Stammbaum ändern: Darin zählt nur, was wirklich eingetragen ist, nichts Vorgeschlagenes. */
export function Echt({ children }: { children: ReactNode }) {
  const { mitbauen, ...stand } = useStand();
  return <StandKontext.Provider value={mitbauen ? { ...stand, baum: mitbauen.echt } : stand}>{children}</StandKontext.Provider>;
}
