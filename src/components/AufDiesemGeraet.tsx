import { ArrowLeftRight, Trash2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { vergissZugang } from "@/drive/anmeldung";
import { entferne, oeffneBestand } from "@/lib/bestand";
import { andererBestand, andererStammbaum } from "@/speicher/browser";
import { useStand } from "@/stand/kontext";

/** Wechseln zwischen eigenem und geteiltem Stammbaum und Entfernen von diesem Gerät. */
export function AufDiesemGeraet() {
  const { drive, speicherstand, fotos, hinweise } = useStand();
  const [anderer, setzeAnderer] = useState<Awaited<ReturnType<typeof andererStammbaum>>>();
  const [frage, setzeFrage] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  useEffect(() => void andererStammbaum().then(setzeAnderer, () => {}), []);
  if (!drive) return null;

  const lokalFertig = speicherstand === "gespeichert" && drive.stand !== "speichert" && drive.stand !== "verbindet";
  const allesDort = !!drive.email && !drive.offen && !offeneFotos && lokalFertig && drive.stand !== "konflikt";
  return (
    <>
      <p>{drive.geteiltVon ? `Geöffnet ist der gemeinsame Stammbaum von ${drive.geteiltVon}.` : "Geöffnet ist dein eigener Stammbaum."}</p>
      {anderer && (
        <Button variant="outline" className="mt-3" disabled={!lokalFertig} onClick={() => {
          // Mit dem falschen Konto käme gleich eine Fehlermeldung.
          if (anderer.verbindung?.email !== drive.email) vergissZugang();
          oeffneBestand(andererBestand);
        }}>
          <ArrowLeftRight aria-hidden="true" />
          {anderer.verbindung?.geteilt ? `Zum Stammbaum von ${anderer.verbindung.geteilt.von}` : "Zum eigenen Stammbaum"}
        </Button>
      )}
      <div className="mt-4 border-t pt-4">
        <p className="mb-3">Auf einem fremden Computer: Entferne den Stammbaum am Ende wieder. In Google Drive bleibt er erhalten.</p>
        <Button variant="outline" disabled={!allesDort} onClick={() => setzeFrage(true)}><Trash2 aria-hidden="true" />Von diesem Gerät entfernen</Button>
        {!allesDort && <p className="mt-2 text-muted-foreground">Das geht erst, wenn alles in Google Drive gesichert ist.</p>}
        <p role="alert" className="mt-2 font-medium text-destructive empty:hidden">{fehler}</p>
      </div>
      <AlertDialog open={frage} onOpenChange={setzeFrage}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Von diesem Gerät entfernen?</AlertDialogTitle>
            <AlertDialogDescription>
              Personen, Fotos und Dokumente verschwinden aus diesem Browser. In Google Drive bleibt alles, und nach dem Anmelden ist es wieder da.
              {hinweise.length > 0 && " Die Prüfliste vom Einlesen gibt es nur hier, sie geht verloren."} Melde dich auf einem fremden Computer danach auch bei Google ab.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                void entferne().then(
                  (weg) => { if (!weg) setzeFehler("Es liegt noch nicht alles in Google Drive. Entfernt wurde nichts."); },
                  () => setzeFehler("Das hat nicht geklappt. Bitte versuche es noch einmal."),
                )
              }
            >
              Entfernen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
