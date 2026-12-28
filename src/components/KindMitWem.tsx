import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { kurzName, partnerIn, partnerschaftenVon, vollerName } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface Props {
  person: Person;
  onZu: () => void;
  /** Leer, wenn der andere Elternteil unbekannt ist. */
  onWahl: (familieId: string) => void;
}

/** Vor dem Eintragen eines Kindes, wenn es mehrere Partner gibt. */
export function KindMitWem({ person, onZu, onWahl }: Props) {
  const { baum } = useStand();
  const familien = partnerschaftenVon(baum, person).map((f) => ({ id: f.id, partner: partnerIn(baum, f, person) }));
  const waehle = (familieId: string) => {
    onZu();
    onWahl(familieId);
  };
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogTitle>Kind hinzufügen</DialogTitle>
        <DialogDescription>Mit wem hat {kurzName(person)} dieses Kind?</DialogDescription>
        <div className="grid gap-2">
          {familien.map(({ id, partner }) => partner && (
            <Button key={id} size="lg" variant="outline" data-knopf="Anderer Elternteil" className="h-auto min-h-12 border-input bg-card whitespace-normal" onClick={() => waehle(id)}>{vollerName(partner)}</Button>
          ))}
          <Button size="lg" variant="outline" className="border-input bg-card" onClick={() => waehle(familien.find((f) => !f.partner)?.id ?? "")}>Jemand anderer oder unbekannt</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
