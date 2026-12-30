import { Download, ExternalLink, Trash2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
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
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { kurzName } from "@/model/abfragen";
import { leseDatum, zeigeDatum } from "@/model/datum";
import { DOKUMENTARTEN, dokumentName, erstBeimOeffnen, hindernisFuerGaeste } from "@/model/dokumente";
import { aendereFoto, loescheFoto, personenAuf } from "@/model/fotos";
import type { Dokument, Medium } from "@/model/typen";
import { useFoto, useStand } from "@/stand/kontext";

interface Props {
  medienId: string;
  /** Eben hinzugefügt: gleich die Angaben ausfüllen. */
  neu?: boolean;
  onZu: () => void;
}

/** Dokument ansehen oder anhören, samt Angaben und Freigabe. Nur einbinden, solange es offen sein soll. */
export function DokumentDialog({ medienId, neu = false, onZu }: Props) {
  const { baum, gast, aendere } = useStand();
  const [bearbeiten, setzeBearbeiten] = useState(neu);
  const [loeschen, setzeLoeschen] = useState(false);
  const medium = baum.medien[medienId];
  if (!medium?.dokument) return null;
  const personen = personenAuf(baum, medienId);
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-4xl">
        <DialogTitle className="pr-10 wrap-break-word">{dokumentName(medium)}</DialogTitle>
        <DialogDescription>
          {[DOKUMENTARTEN[medium.dokument.art], medium.datum && zeigeDatum(medium.datum), personen.map(kurzName).join(", ")].filter(Boolean).join(" · ")}
        </DialogDescription>
        <Inhalt medium={medium} />
        {bearbeiten && !gast && <Angaben medium={medium} abbrechen={neu ? "Später ausfüllen" : "Abbrechen"} onZu={onZu} onLoeschen={() => setzeLoeschen(true)} />}
        {!bearbeiten && !gast && (
          <>
            <p className="text-muted-foreground">{medium.dokument.frei && !hindernisFuerGaeste(baum, medium) ? "Gäste sehen es im Familien-Link." : "Gäste sehen es nicht."}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setzeBearbeiten(true)}>Angaben und Freigabe</Button>
              <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setzeLoeschen(true)}>
                <Trash2 aria-hidden="true" />
                Dokument löschen
              </Button>
            </div>
          </>
        )}
        <AlertDialog open={loeschen} onOpenChange={setzeLoeschen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Dokument löschen?</AlertDialogTitle>
              <AlertDialogDescription>
                Es kommt für 30 Tage in den Papierkorb. Die Datei im Google-Drive-Ordner „Dokumente“ bleibt erhalten.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  aendere("Dokument gelöscht", (stand, urheber) => loescheFoto(stand, medienId, urheber), {});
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

function Inhalt({ medium }: { medium: Medium }) {
  const { fotos, drive, gast } = useStand();
  const { format } = medium.dokument!;
  const vorhanden = useFoto(medium.id);
  const [fehler, setzeFehler] = useState(false);
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  const holt = !vorhanden && erstBeimOeffnen(medium) && verbunden && !fehler;
  const holeDatei = useRef(drive?.holeDatei);
  useEffect(() => {
    if (!holt) return;
    holeDatei.current?.(medium.id)
      .then((klein) => (klein ? fotos.lege([{ id: medium.id, klein, offen: false }]) : setzeFehler(true)))
      .catch(() => setzeFehler(true));
  }, [holt, medium.id, fotos]);

  // Die Art selbst setzen: Was als Seite dieser Adresse aufginge, dürfte sonst alles.
  const daten = vorhanden && format === "pdf" ? fotos.eintrag(medium.id)?.klein : undefined;
  const pdf = useMemo(() => daten && URL.createObjectURL(new Blob([daten], { type: "application/pdf" })), [daten]);
  useEffect(() => () => void (pdf && URL.revokeObjectURL(pdf)), [pdf]);

  if (!vorhanden) {
    return (
      <p role="status">
        {holt ? "Wird aus Google Drive geladen …"
          : gast ? "Diese Datei fehlt leider."
          : !erstBeimOeffnen(medium) ? "Die Datei ist noch nicht auf diesem Gerät."
          : verbunden ? "Die Datei ließ sich nicht laden. Sie liegt in Google Drive im Ordner „Dokumente“."
          : "Verbinde dich mit Google Drive, um die Datei zu öffnen."}
      </p>
    );
  }
  if (format === "bild") {
    return <img src={vorhanden} alt={dokumentName(medium)} className="mx-auto max-h-[70dvh] rounded-lg object-contain" />;
  }
  if (format === "ton") {
    return <audio controls src={vorhanden} aria-label={dokumentName(medium)} className="w-full" />;
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild><a href={pdf} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />PDF öffnen</a></Button>
      <Button asChild variant="outline"><a href={pdf} download={medium.dateiname || `${dokumentName(medium)}.pdf`}><Download aria-hidden="true" />Herunterladen</a></Button>
    </div>
  );
}

function Angaben({ medium, abbrechen, onZu, onLoeschen }: { medium: Medium; abbrechen: string; onZu: () => void; onLoeschen: () => void }) {
  const { baum, aendere } = useStand();
  const id = useId();
  const [titel, setzeTitel] = useState(medium.titel ?? "");
  const [datum, setzeDatum] = useState(medium.datum?.text ?? "");
  const [art, setzeArt] = useState(medium.dokument!.art);
  const [frei, setzeFrei] = useState(!!medium.dokument!.frei);
  const [personIds, setzePersonIds] = useState(() => personenAuf(baum, medium.id).map((p) => p.id));
  const hindernis = hindernisFuerGaeste(baum, medium);
  const geaendert = frei !== !!medium.dokument!.frei || [...personIds].sort().join() !== personenAuf(baum, medium.id).map((p) => p.id).sort().join();

  const speichere = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const dokument: Dokument = { ...medium.dokument!, art };
    if (frei) dokument.frei = true;
    else delete dokument.frei;
    aendere("Gespeichert", (stand, urheber) =>
      aendereFoto(stand, medium.id, { titel: titel.trim() || undefined, datum: leseDatum(datum), personIds, hauptfotoVon: [], dokument }, urheber),
    );
    onZu();
  };

  return (
    <form onSubmit={speichere} noValidate data-geaendert={geaendert ? "" : undefined} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-1.5">
          <Label htmlFor={`${id}-titel`}>Titel</Label>
          <Input id={`${id}-titel`} value={titel} placeholder="z. B. Taufschein" onChange={(e) => setzeTitel(e.target.value)} autoComplete="off" />
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor={`${id}-art`}>Art</Label>
          <NativeSelect id={`${id}-art`} value={art} onChange={(e) => setzeArt(e.target.value as Dokument["art"])}>
            {Object.entries(DOKUMENTARTEN).map(([wert, name]) => <NativeSelectOption key={wert} value={wert}>{name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <DatumFeld beschriftung="Datum" wert={datum} onWert={setzeDatum} />
      </div>
      <section aria-labelledby={`${id}-wer`}>
        <h3 id={`${id}-wer`} className="font-serif text-lg font-semibold">Zu wem gehört es?</h3>
        <PersonenZuordnung personIds={personIds} onPersonIds={setzePersonIds} entfernen="gehört nicht dazu" />
      </section>
      <div>
        <div className="flex min-h-11 items-center gap-3">
          <Switch id={`${id}-frei`} checked={frei} onCheckedChange={setzeFrei} />
          <Label htmlFor={`${id}-frei`} className="flex min-h-11 items-center text-base">Gäste dürfen es im Familien-Link sehen</Label>
        </div>
        <p className="leading-snug text-muted-foreground">
          {frei && hindernis ? `Der Link zeigt es trotzdem nicht: ${hindernis}`
            : "Urkunden nennen oft auch Lebende. Der Link wird etwa 5 Minuten nach der letzten Änderung von selbst erneuert, sofort geht es unter „Teilen und mitarbeiten“ beim Familien-Link."}
        </p>
      </div>
      {!personIds.length && <p role="status" className="font-medium">Bitte wähle noch, zu wem es gehört. Soll es ganz weg, nimm „Dokument löschen“.</p>}
      <FensterKnoepfe wort="Speichern" gesperrt={!personIds.length} abbrechen={abbrechen} onAbbrechen={onZu}>
        <Button type="button" size="lg" variant="ghost" className="text-destructive hover:text-destructive sm:ml-auto" onClick={onLoeschen}><Trash2 aria-hidden="true" />Dokument löschen</Button>
      </FensterKnoepfe>
    </form>
  );
}
