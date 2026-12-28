import { useState, type FormEvent } from "react";
import { PartnerschaftFelder } from "@/components/PartnerschaftFelder";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { paarname } from "@/model/abfragen";
import { aendertEtwas, liesPartnerschaft, meldungZu, nurGeaenderteNamen, setzePartnerschaft, type Paarstand } from "@/model/partnerschaft";
import type { Familie } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface Props {
  familieId: string;
  /** Schon gewählt, etwa „Geschieden“ nach einer Rückfrage. */
  stand?: Paarstand;
  onZu: () => void;
}

/** Alles zu einem Paar in einem Fenster; von den Ringen und der Heiratszeile aus erreichbar. Nur einbinden, solange es offen sein soll. */
export function PartnerschaftFenster({ familieId, ...rest }: Props) {
  const familie = useStand().baum.familien[familieId];
  return familie ? <Formular familie={familie} {...rest} /> : null;
}

function Formular({ familie, stand, onZu }: { familie: Familie } & Omit<Props, "familieId">) {
  const { baum, aendere } = useStand();
  const [anfang] = useState(() => liesPartnerschaft(baum, familie));
  const [wert, setzeWert] = useState(() => ({ ...anfang, ...(stand && { stand }) }));
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog kann im React-Baum des Formulars „Bearbeiten“ liegen; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    // „Gespeichert“ nur, wenn sich wirklich etwas ändert.
    const neu = nurGeaenderteNamen(anfang, wert);
    if (aendertEtwas(baum, familie, neu)) aendere(meldungZu(baum, familie, neu), (b, urheber) => setzePartnerschaft(b, familie.id, neu, urheber));
    onZu();
  };
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogTitle>{paarname(baum, familie.id)}</DialogTitle>
        <DialogDescription>{wert.stand && wert.stand !== "unverheiratet" ? "Trag ein, was du weißt, der Rest kann leer bleiben." : "Sind oder waren die beiden verheiratet?"}</DialogDescription>
        <form onSubmit={speichere} noValidate data-geaendert={wert.stand !== anfang.stand ? "" : undefined} className="grid gap-5">
          <PartnerschaftFelder familie={familie} wert={wert} onWert={setzeWert} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={!wert.stand}>Speichern</Button>
            <Button type="button" size="lg" variant="outline" onClick={onZu}>Abbrechen</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
