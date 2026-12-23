import { Star, Trash2, UserPlus, X } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import { PersonenSuche } from "@/components/PersonenSuche";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { kurzName } from "@/model/abfragen";
import { leseDatum, zeigeDatum } from "@/model/datum";
import { aendereFoto, loescheFoto, personenAuf } from "@/model/fotos";
import { useFoto, useStand } from "@/stand/kontext";

/** Großes Bild mit Titel, Datum und den Personen darauf. Nur einbinden, solange es offen sein soll. */
export function FotoDialog({ medienId, onZu }: { medienId: string; onZu: () => void }) {
  const { baum, aendere, gast } = useStand();
  const id = useId();
  const adresse = useFoto(medienId);
  const medium = baum.medien[medienId];
  const [titel, setzeTitel] = useState(medium?.titel ?? "");
  const [datum, setzeDatum] = useState(medium?.datum?.text ?? "");
  const [personIds, setzePersonIds] = useState(() => personenAuf(baum, medienId).map((p) => p.id));
  const [haupt, setzeHaupt] = useState(() => personenAuf(baum, medienId).filter((p) => p.hauptfotoId === medienId).map((p) => p.id));
  const [suche, setzeSuche] = useState(false);
  const [bearbeiten, setzeBearbeiten] = useState(!adresse);
  const [loeschen, setzeLoeschen] = useState(false);
  if (!medium) return null;
  const personen = personIds.flatMap((p) => baum.personen[p] ?? []);
  const name = medium.titel ?? (medium.dateiname || "Foto");
  const schalte = (liste: string[], wert: string) => (liste.includes(wert) ? liste.filter((x) => x !== wert) : [...liste, wert]);

  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog kann im React-Baum des Formulars „Bearbeiten“ liegen; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    const angaben = { titel: titel.trim() || undefined, datum: leseDatum(datum), personIds, hauptfotoVon: haupt };
    aendere("Gespeichert", (stand, urheber) => aendereFoto(stand, medienId, angaben, urheber));
    onZu();
  };

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-4xl">
        <DialogTitle className="pr-10 wrap-break-word">{name}</DialogTitle>
        <DialogDescription>
          {[medium.datum && zeigeDatum(medium.datum), personen.map(kurzName).join(", ")].filter(Boolean).join(" · ") || "Noch niemandem zugeordnet"}
        </DialogDescription>
        {adresse ? (
          <img src={adresse} alt={name} className="mx-auto max-h-[62dvh] rounded-lg object-contain" />
        ) : (
          <p>
            Von diesem Foto ist nur der Name „{medium.dateiname}“ bekannt. Füge die Bilddatei unter „Daten“, „Fotos
            hinzufügen“ dazu.
          </p>
        )}
        {gast ? null : !bearbeiten ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setzeBearbeiten(true)}>Titel, Datum, Personen</Button>
            <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setzeLoeschen(true)}>
              <Trash2 aria-hidden="true" />
              Foto löschen
            </Button>
          </div>
        ) : (
          <form onSubmit={speichere} noValidate className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid content-start gap-1.5">
                <Label htmlFor={`${id}-titel`}>Titel</Label>
                <Input id={`${id}-titel`} value={titel} onChange={(e) => setzeTitel(e.target.value)} autoComplete="off" />
              </div>
              <DatumFeld beschriftung="Aufgenommen" wert={datum} onWert={setzeDatum} />
            </div>
            <section aria-labelledby={`${id}-wer`}>
              <h3 id={`${id}-wer`} className="font-serif text-lg font-semibold">Wer ist zu sehen?</h3>
              <ul className="mt-1 divide-y">
                {personen.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-1 py-1.5">
                    <span className="min-w-40 flex-1">{kurzName(p)}</span>
                    <Button type="button" variant={haupt.includes(p.id) ? "secondary" : "ghost"} className="px-3" aria-pressed={haupt.includes(p.id)} onClick={() => setzeHaupt((h) => schalte(h, p.id))}>
                      <Star aria-hidden="true" className={haupt.includes(p.id) ? "fill-current" : undefined} />
                      Hauptfoto<span className="sr-only"> von {kurzName(p)}</span>
                    </Button>
                    <Button type="button" variant="ghost" size="icon" aria-label={`${kurzName(p)} ist nicht zu sehen`} onClick={() => setzePersonIds((x) => schalte(x, p.id))}><X /></Button>
                  </li>
                ))}
              </ul>
              {suche ? (
                <PersonenSuche
                  autoFocus
                  auswahl={Object.values(baum.personen).filter((p) => !personIds.includes(p.id))}
                  onWahl={(p) => {
                    setzePersonIds((x) => [...x, p.id]);
                    setzeSuche(false);
                  }}
                />
              ) : (
                <Button type="button" variant="outline" className="mt-2 border-dashed border-input bg-card" onClick={() => setzeSuche(true)}>
                  <UserPlus aria-hidden="true" />
                  Weitere Person
                </Button>
              )}
            </section>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="lg">Speichern</Button>
              <Button type="button" size="lg" variant="outline" onClick={onZu}>Abbrechen</Button>
            </div>
          </form>
        )}
        <AlertDialog open={loeschen} onOpenChange={setzeLoeschen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Foto löschen?</AlertDialogTitle>
              <AlertDialogDescription>
                Es kommt für 30 Tage in den Papierkorb. Das Original im Google-Drive-Ordner „Fotos“ bleibt erhalten.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  aendere("Foto gelöscht", (stand, urheber) => loescheFoto(stand, medienId, urheber));
                  onZu();
                }}
              >
                Löschen
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
