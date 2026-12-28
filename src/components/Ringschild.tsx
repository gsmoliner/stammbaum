import type { ReactElement } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { paartext } from "@/model/paartext";
import { useStand } from "@/stand/kontext";

/** Schild an den Ringen beim Darüberfahren: verheiratet seit wann, wo und bis wann. `aendern`: Ein Klick öffnet das Fenster dazu. */
export function Ringschild({ familieId, aendern, children }: { familieId: string; aendern?: boolean; children: ReactElement }) {
  const { baum, gast } = useStand();
  const familie = baum.familien[familieId];
  if (!familie) return children;
  return (
    <Tooltip text={<>{paartext(baum, familie, !!gast)}{aendern && <span className="block text-muted-foreground">Klicken zum Ändern</span>}</>}>
      {children}
    </Tooltip>
  );
}
