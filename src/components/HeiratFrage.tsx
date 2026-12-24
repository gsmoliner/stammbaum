import { useState } from "react";
import { FamilieBearbeiten } from "@/components/FamilieBearbeiten";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { paarname } from "@/model/abfragen";
import { trageHeiratEin } from "@/model/bearbeiten";
import { useStand } from "@/stand/kontext";

/** Ein Klick genügt für „verheiratet“; das Datum kann gleich oder später dazukommen. */
export function HeiratFrage({ familieId, onZu }: { familieId: string; onZu: () => void }) {
  const { baum, aendere } = useStand();
  const [genau, setzeGenau] = useState(false);
  if (genau) return <FamilieBearbeiten familieId={familieId} onZu={onZu} />;
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent>
        <DialogTitle>{paarname(baum, familieId)}</DialogTitle>
        <DialogDescription>Hier ist keine Heirat eingetragen. Waren die beiden verheiratet?</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="lg"
            onClick={() => {
              aendere("Als verheiratet eingetragen", (stand, urheber) => trageHeiratEin(stand, familieId, urheber));
              onZu();
            }}
          >
            Verheiratet
          </Button>
          <Button type="button" size="lg" variant="outline" onClick={() => setzeGenau(true)}>Mit Datum eintragen</Button>
          <Button type="button" size="lg" variant="ghost" onClick={onZu}>So lassen</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
