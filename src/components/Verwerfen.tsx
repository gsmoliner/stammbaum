import { useRef } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Props {
  offen: boolean;
  text?: string;
  onBleiben: () => void;
  onVerwerfen: () => void;
  /** Fehlt, wo es (noch) nicht geht, etwa weil eine Angabe fehlt. `wort` heißt wie der Knopf, um den es geht. */
  speichern?: { wort: string; tu: () => void };
}

/** Dieselbe Rückfrage überall, wo Angefangenes sonst wortlos verschwände: in Fenstern und beim Verlassen einer Seite. */
export function Verwerfen({ offen, text = "Du hast etwas eingegeben, aber noch nicht gespeichert.", onBleiben, onVerwerfen, speichern }: Props) {
  // Auch „Verwerfen“ und „Speichern“ schließen die Frage. Das darf nicht als „Bleiben“ gelten.
  const weg = useRef(false);
  return (
    <AlertDialog
      open={offen}
      onOpenChange={(auf) => {
        if (!auf && !weg.current) onBleiben();
        weg.current = false;
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{speichern?.wort === "Speichern" ? "Änderungen speichern?" : "Eingaben verwerfen?"}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Weiter bearbeiten</AlertDialogCancel>
          <AlertDialogAction
            variant={speichern ? "ghost" : "destructive"}
            className={speichern && "text-destructive hover:text-destructive max-sm:-order-1"}
            onClick={() => {
              weg.current = true;
              onVerwerfen();
            }}
          >
            Verwerfen
          </AlertDialogAction>
          {speichern && (
            <AlertDialogAction
              onClick={() => {
                weg.current = true;
                speichern.tu();
              }}
            >
              {speichern.wort}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
