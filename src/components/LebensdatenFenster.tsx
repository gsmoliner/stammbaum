import { useId, useRef, useState, type FormEvent } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { alleOrte, kurzName } from "@/model/abfragen";
import { kannLeben, liesLebensdatum, mitLebensdatum, setzeLebensdatum, verliertAngaben, type Lebensart } from "@/model/lebensdaten";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface Props {
  person: Person;
  art: Lebensart;
  onZu: () => void;
}

/** Datum und Ort von Geburt oder Tod, vom Lebensweg aus erreichbar. Nur einbinden, solange es offen sein soll. */
export function LebensdatenFenster({ person, art, onZu }: Props) {
  const { baum, aendere } = useStand();
  const id = useId();
  const felder = useRef<HTMLDivElement>(null);
  const [anfang] = useState(() => liesLebensdatum(person, art));
  const [wert, setzeWert] = useState(anfang);
  const [frage, setzeFrage] = useState(false);
  const waehlbar = art === "tod" && kannLeben(person);
  const mitFeldern = art === "geburt" || wert.verstorben;
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // „Gespeichert“ nur, wenn sich wirklich etwas ändert.
    if (mitLebensdatum(person, art, anfang, wert) !== person) {
      const meldung = wert.verstorben === anfang.verstorben ? "Gespeichert" : wert.verstorben ? "Als verstorben eingetragen" : "Als lebend eingetragen";
      aendere(meldung, (b, urheber) => setzeLebensdatum(b, person.id, art, anfang, wert, urheber));
    }
    onZu();
  };
  const waehle = (verstorben: boolean) => (!verstorben && wert.verstorben && verliertAngaben(person) ? setzeFrage(true) : setzeWert({ ...wert, verstorben }));
  const [datumswort, ortswort] = art === "geburt" ? ["Geburtsdatum", "Geburtsort"] : ["Sterbedatum", "Sterbeort"];
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent
        className="sm:max-w-xl"
        onOpenAutoFocus={(e) => {
          // Gleich dorthin, wo etwas fehlt.
          const alle = [...(felder.current?.querySelectorAll("input") ?? [])];
          const feld = alle.find((f) => !f.value) ?? alle[0];
          if (!feld) return;
          e.preventDefault();
          feld.focus();
        }}
      >
        <DialogTitle className="pr-10 leading-snug">{art === "geburt" ? "Geburt von " : anfang.verstorben ? "Tod von " : ""}{kurzName(person)}</DialogTitle>
        <DialogDescription>{mitFeldern ? "Trag ein, was du weißt, der Rest kann leer bleiben." : "Lebt oder verstorben?"}</DialogDescription>
        <form onSubmit={speichere} noValidate data-geaendert={wert.verstorben !== anfang.verstorben ? "" : undefined} className="grid gap-5">
          {waehlbar && (
            <div role="group" aria-label={`${kurzName(person)}: lebt oder verstorben?`} className="grid max-w-sm grid-cols-2 gap-2">
              {([[false, "Lebt"], [true, "Verstorben"]] as const).map(([verstorben, text]) => (
                <Button
                  key={text}
                  type="button"
                  variant="outline"
                  aria-pressed={wert.verstorben === verstorben}
                  onClick={() => waehle(verstorben)}
                  className="h-auto min-h-12 border-input bg-card px-2 py-1.5 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  {text}
                </Button>
              ))}
            </div>
          )}
          {mitFeldern && (
            <div ref={felder} className="grid min-w-0 gap-4 sm:grid-cols-2">
              <DatumFeld beschriftung={datumswort} wert={wert.datum} onWert={(datum) => setzeWert({ ...wert, datum })} />
              <div className="grid content-start gap-1.5">
                <Label htmlFor={`${id}-ort`}>{ortswort}</Label>
                <Input id={`${id}-ort`} list={`${id}-orte`} value={wert.ort} onChange={(e) => setzeWert({ ...wert, ort: e.target.value })} autoComplete="off" />
                <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg">Speichern</Button>
            <Button type="button" size="lg" variant="outline" onClick={onZu}>Abbrechen</Button>
          </div>
        </form>
        <AlertDialog open={frage} onOpenChange={setzeFrage}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Angaben zum Tod entfernen?</AlertDialogTitle>
              <AlertDialogDescription>Beim Speichern verschwindet, was zum Tod eingetragen ist, auch unter „Leben“.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => setzeWert({ ...wert, verstorben: false })}>Entfernen</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
