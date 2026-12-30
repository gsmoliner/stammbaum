import { useId, useRef, useState, type FormEvent } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { alleOrte, kurzName, ereignis } from "@/model/abfragen";
import { kannLeben, liesLebensdatum, mitLebensdatum, nurBegraebnis, verliertAngaben, type Lebensart } from "@/model/lebensdaten";
import { speicherePerson } from "@/model/bearbeiten";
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
  const [grabAnfang] = useState(() => (art === "tod" && nurBegraebnis(person) ? liesLebensdatum(person, "begraebnis") : undefined));
  const [grab, setzeGrab] = useState(grabAnfang);
  const waehlbar = art === "tod" && kannLeben(person);
  const mitFeldern = art === "geburt" || wert.verstorben;
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // „Gespeichert“ nur, wenn sich wirklich etwas ändert.
    const mit = (p: Person) => {
      const neu = mitLebensdatum(p, art, anfang, wert);
      return grabAnfang && grab ? mitLebensdatum(neu, "begraebnis", grabAnfang, grab) : neu;
    };
    if (mit(person) !== person) {
      const meldung = wert.verstorben === anfang.verstorben ? "Gespeichert" : wert.verstorben ? "Als verstorben eingetragen" : "Als lebend eingetragen";
      aendere(meldung, (b, urheber) => {
        const jetzt = b.personen[person.id];
        const neu = jetzt && mit(jetzt);
        return !neu || neu === jetzt ? b : speicherePerson(b, neu, urheber);
      });
    }
    onZu();
  };
  const waehle = (verstorben: boolean) => (!verstorben && wert.verstorben && verliertAngaben(person) ? setzeFrage(true) : setzeWert({ ...wert, verstorben }));
  const [datumswort, ortswort] = art === "geburt" ? ["Geburtsdatum", "Geburtsort"] : ["Sterbedatum", "Sterbeort"];
  // Nur zum Vergleich: Ein Tod vor der Geburt soll gleich auffallen.
  const gegenueber = art === "geburt" ? { tod: ereignis(person, "tod")?.datum?.text } : { geburt: ereignis(person, "geburt")?.datum?.text };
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
        <DialogTitle className="pr-10 leading-snug">{art === "geburt" ? "Geburt von " : grabAnfang ? "Tod und Begräbnis von " : anfang.verstorben ? "Tod von " : ""}{kurzName(person)}</DialogTitle>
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
              <DatumFeld beschriftung={datumswort} {...gegenueber} wert={wert.datum} onWert={(datum) => setzeWert({ ...wert, datum })} />
              <div className="grid content-start gap-1.5">
                <Label htmlFor={`${id}-ort`}>{ortswort}</Label>
                <Input id={`${id}-ort`} list={`${id}-orte`} value={wert.ort} onChange={(e) => setzeWert({ ...wert, ort: e.target.value })} autoComplete="off" />
              </div>
              {grab && (
                <>
                  <DatumFeld beschriftung="Datum des Begräbnisses" {...gegenueber} wert={grab.datum} onWert={(datum) => setzeGrab({ ...grab, datum })} />
                  <div className="grid content-start gap-1.5">
                    <Label htmlFor={`${id}-grabort`}>Ort des Begräbnisses</Label>
                    <Input id={`${id}-grabort`} list={`${id}-orte`} value={grab.ort} onChange={(e) => setzeGrab({ ...grab, ort: e.target.value })} autoComplete="off" />
                  </div>
                </>
              )}
              <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>
            </div>
          )}
          <FensterKnoepfe wort="Speichern" onAbbrechen={onZu} />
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
