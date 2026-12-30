import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { kennzeichen, type Kennzeichen } from "@/drive/abgleich";
import { ladeAlsDatei } from "@/lib/ausgabe";
import { zeigeZeitpunkt } from "@/model/datum";
import type { Stammbaum } from "@/model/typen";

interface Props {
  offen: boolean;
  /** Die andere Fassung liegt in Google Drive, nicht in einem zweiten Fenster. */
  drive?: boolean;
  /** Woran sich die andere Fassung erkennen lässt, soweit bekannt. */
  dort?: Kennzeichen;
  /** Warum die letzte Wahl nicht gelang. */
  fehler?: string;
  baum: Stammbaum;
  onAndere: () => void;
  onEigene: () => void;
}

export function KonfliktDialog({ offen, drive, dort, fehler, baum, onAndere, onEigene }: Props) {
  return (
    <AlertDialog open={offen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {drive ? "In Google Drive liegt eine andere Fassung" : "Der Stammbaum wurde inzwischen geändert"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {drive
              ? "Dort wurde gespeichert, ohne dass deine Änderungen von hier schon dabei waren."
              : "Ein anderes Fenster hat den Stammbaum von diesem Gerät entfernt oder in einer Form gespeichert, die dieses hier nicht lesen kann."}{" "}
            Deine Fassung ist noch da.
            Welche Fassung soll gelten?{" "}
            {drive
              ? "Die andere hebt die App vorher auf. Du findest sie in den „Einstellungen“ bei den Sicherungen."
              : "Die jeweils andere geht verloren. Deine kannst du vorher als Datei sichern, ohne Fotos und Dokumente."}
          </AlertDialogDescription>
          {fehler && <p role="alert" className="font-medium text-destructive">{fehler}</p>}
        </AlertDialogHeader>
        {dort && (
          <dl className="grid grid-cols-2 gap-2 leading-snug">
            {([["Meine Fassung", kennzeichen(baum)], ["Andere Fassung", dort]] as const).map(([name, k]) => (
              <div key={name} className="rounded-lg border bg-background p-3">
                <dt className="font-semibold">{name}</dt>
                <dd>{k.personen === 1 ? "1 Person" : `${k.personen} Personen`}</dd>
                <dd className="text-muted-foreground">zuletzt geändert: {zeigeZeitpunkt(k.zeit)}</dd>
              </div>
            ))}
          </dl>
        )}
        <Button variant="outline" onClick={() => ladeAlsDatei(baum)}>Meine Fassung als Datei sichern</Button>
        <AlertDialogFooter>
          <Button variant="outline" onClick={onEigene}>Meine Fassung behalten</Button>
          <AlertDialogAction onClick={onAndere}>Andere Fassung laden</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
