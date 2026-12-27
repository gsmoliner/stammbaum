import { useMemo } from "react";
import { lebensjahre } from "@/model/abfragen";
import {
  alsPerson, KEINE_VORSCHLAEGE, SICHERHEIT, vorschlaegeAnLuecken,
  type Elternrolle, type Lueckenvorschlaege, type Lueckenvorschlag,
} from "@/model/funde";
import { useStand } from "@/stand/kontext";

export const MOEGLICH: Record<Elternrolle, string> = { vater: "Möglicher Vater", mutter: "Mögliche Mutter" };

/** Funde der Recherche für fehlende Eltern. Leer für Gäste, Bearbeiter und solange nichts geladen ist. */
export function useLueckenvorschlaege(): Lueckenvorschlaege {
  const { baum, gast, drive } = useStand();
  const stand = gast || drive?.geteiltVon ? undefined : drive?.funde.stand;
  return useMemo(() => (stand ? vorschlaegeAnLuecken(baum, stand) : KEINE_VORSCHLAEGE), [baum, stand]);
}

export const jahreVon = ({ fund }: Lueckenvorschlag) => {
  const jahre = lebensjahre(alsPerson(fund));
  return jahre === "Daten unbekannt" ? "" : jahre;
};
export const stufe = ({ fund }: Lueckenvorschlag) => SICHERHEIT[fund.sicherheit].toLowerCase();
