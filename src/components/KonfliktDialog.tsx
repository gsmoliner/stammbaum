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
import { ladeAlsDatei } from "@/lib/ausgabe";
import type { Stammbaum } from "@/model/typen";

interface Props {
  offen: boolean;
  /** Die andere Fassung liegt in Google Drive, nicht in einem zweiten Fenster. */
  drive?: boolean;
  /** Warum die letzte Wahl nicht gelang. */
  fehler?: string;
  baum: Stammbaum;
  onAndere: () => void;
  onEigene: () => void;
}

export function KonfliktDialog({ offen, drive, fehler, baum, onAndere, onEigene }: Props) {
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
              : "In einem anderen Fenster wurde gespeichert, während du hier gearbeitet hast."}{" "}
            Überschrieben wurde nichts.
            Welche Fassung soll gelten?{" "}
            {drive
              ? "Die andere hebt die App vorher auf. Du findest sie in den „Einstellungen“ bei den Sicherungen."
              : "Die jeweils andere geht verloren. Deine kannst du vorher als Datei sichern."}
          </AlertDialogDescription>
          {fehler && <p role="alert" className="font-medium text-destructive">{fehler}</p>}
        </AlertDialogHeader>
        <Button variant="outline" onClick={() => ladeAlsDatei(baum)}>Meine Fassung als Datei sichern</Button>
        <AlertDialogFooter>
          <Button variant="outline" onClick={onEigene}>Meine Fassung behalten</Button>
          <AlertDialogAction onClick={onAndere}>Andere Fassung laden</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
