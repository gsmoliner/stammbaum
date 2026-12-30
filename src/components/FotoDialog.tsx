import { ImagePlus, Star, Trash2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { DatumFeld } from "@/components/DatumFeld";
import { PersonenZuordnung } from "@/components/PersonenZuordnung";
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
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { kurzName } from "@/model/abfragen";
import { useFensterschutz } from "@/lib/fensterschutz";
import { leseDatum, zeigeDatum } from "@/model/datum";
import { aendereFoto, hoefeAuf, loescheFoto, personenAuf } from "@/model/fotos";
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
  const [bearbeiten, setzeBearbeiten] = useState(!adresse);
  const [loeschen, setzeLoeschen] = useState(false);
  if (!medium) return null;
  const personen = personIds.flatMap((p) => baum.personen[p] ?? []);
  const [vorher, warHaupt] = [personenAuf(baum, medienId).map((p) => p.id), personenAuf(baum, medienId).filter((p) => p.hauptfotoId === medienId).map((p) => p.id)];
  const geaendert = [...personIds].sort().join() !== vorher.sort().join() || [...haupt].sort().join() !== warHaupt.sort().join();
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

  const loeschknopf = (
    <Button type="button" size={bearbeiten ? "lg" : undefined} variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setzeLoeschen(true)}>
      <Trash2 aria-hidden="true" />
      Foto löschen
    </Button>
  );

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-4xl">
        <DialogTitle className="pr-10 wrap-break-word">{name}</DialogTitle>
        <DialogDescription>
          {[medium.datum && zeigeDatum(medium.datum), personen.map(kurzName).join(", "), hoefeAuf(baum, medienId).map((h) => `Hof ${h.name}`).join(", ")].filter(Boolean).join(" · ") || "Noch niemandem zugeordnet"}
        </DialogDescription>
        {adresse ? (
          <img src={adresse} alt={name} className="mx-auto max-h-[62dvh] rounded-lg object-contain" />
        ) : (
          <div>
            <p>
              Von diesem Foto ist nur der Name „{medium.dateiname}“ bekannt.{!gast && " Hast du die Bilddatei, dann füge sie hinzu. Sonst kannst du den Eintrag löschen."}
            </p>
            {!gast && <ZuDenFotos onZu={onZu} />}
          </div>
        )}
        {gast ? null : !bearbeiten ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setzeBearbeiten(true)}>Titel, Datum, Personen</Button>
            {loeschknopf}
          </div>
        ) : (
          <form onSubmit={speichere} noValidate data-geaendert={geaendert ? "" : undefined} className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid content-start gap-1.5">
                <Label htmlFor={`${id}-titel`}>Titel</Label>
                <Input id={`${id}-titel`} value={titel} onChange={(e) => setzeTitel(e.target.value)} autoComplete="off" />
              </div>
              <DatumFeld beschriftung="Aufgenommen" wert={datum} onWert={setzeDatum} />
            </div>
            <section aria-labelledby={`${id}-wer`}>
              <h3 id={`${id}-wer`} className="font-serif text-lg font-semibold">Wer ist zu sehen?</h3>
              <PersonenZuordnung
                personIds={personIds}
                onPersonIds={setzePersonIds}
                entfernen="ist nicht zu sehen"
                zusatz={(p) => (
                  <Button type="button" variant={haupt.includes(p.id) ? "secondary" : "ghost"} className="px-3" aria-pressed={haupt.includes(p.id)} onClick={() => setzeHaupt((h) => schalte(h, p.id))}>
                    <Star aria-hidden="true" className={haupt.includes(p.id) ? "fill-current" : undefined} />
                    Hauptfoto<span className="sr-only"> von {kurzName(p)}</span>
                  </Button>
                )}
              />
            </section>
            <FensterKnoepfe wort="Speichern" onAbbrechen={onZu}>{loeschknopf}</FensterKnoepfe>
          </form>
        )}
        <AlertDialog open={loeschen} onOpenChange={setzeLoeschen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Foto löschen?</AlertDialogTitle>
              <AlertDialogDescription>
                {adresse
                  ? "Es kommt für 30 Tage in den Papierkorb. Das Original im Google-Drive-Ordner „Fotos“ bleibt erhalten."
                  : "Der Eintrag kommt für 30 Tage in den Papierkorb. Ein Bild dazu gibt es auf diesem Gerät nicht."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  aendere("Foto gelöscht", (stand, urheber) => loescheFoto(stand, medienId, urheber), {});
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

/** Eigener Baustein, weil nur innerhalb des Fensters nachgefragt wird, ob Eingetipptes verworfen werden darf. */
function ZuDenFotos({ onZu }: { onZu: () => void }) {
  const schuetze = useFensterschutz();
  const navigiere = useNavigate();
  return (
    <Button type="button" variant="outline" className="mt-3" onClick={() => schuetze(() => { onZu(); void navigiere("/fotos"); })}>
      <ImagePlus aria-hidden="true" />
      Fotos hinzufügen
    </Button>
  );
}
