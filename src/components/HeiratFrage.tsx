import { useState, type FormEvent } from "react";
import { HeiratAngaben } from "@/components/HeiratAngaben";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { paarname, partnerIds } from "@/model/abfragen";
import { uebernimmAntwort, type Heiratsantwort } from "@/model/heirat";
import { useStand } from "@/stand/kontext";

/** „Verheiratet“ genügt; Datum, Ort und die Namen danach können gleich oder später dazukommen. */
export function HeiratFrage({ familieId, onZu }: { familieId: string; onZu: () => void }) {
  const { baum, aendere } = useStand();
  const [antwort, setzeAntwort] = useState<Heiratsantwort>({});
  const [eine, andere] = partnerIds(baum.familien[familieId]!).map((id) => baum.personen[id]);
  if (!eine || !andere) return null;
  const sende = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog kann im React-Baum eines anderen Formulars liegen; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    aendere("Als verheiratet eingetragen", (stand, urheber) => uebernimmAntwort(stand, eine.id, andere.id, antwort, urheber));
    onZu();
  };
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogTitle>{paarname(baum, familieId)}</DialogTitle>
        {antwort.verheiratet ? (
          <>
            <DialogDescription>Trag ein, was du weißt, der Rest kann leer bleiben.</DialogDescription>
            <form onSubmit={sende} noValidate className="grid gap-5">
              <HeiratAngaben paar={[eine, andere]} wert={antwort} onWert={setzeAntwort} />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="lg">Eintragen</Button>
                <Button type="button" size="lg" variant="outline" onClick={onZu}>Abbrechen</Button>
              </div>
            </form>
          </>
        ) : (
          <>
            <DialogDescription>Hier ist keine Heirat eingetragen. Waren die beiden verheiratet?</DialogDescription>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="lg" onClick={() => setzeAntwort({ verheiratet: "ja" })}>Verheiratet</Button>
              <Button type="button" size="lg" variant="ghost" onClick={onZu}>So lassen</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
