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
  /** Ersetzt die übliche Frage, etwa wenn sich das Eingegebene so gar nicht speichern lässt. */
  titel?: string;
  verwerfen?: string;
  /** Bietet zusätzlich an, das Bearbeitete ganz zu löschen. */
  loeschen?: { wort: string; tu: () => void };
  /** Wohin der Fokus danach geht; ohne `preventDefault` dorthin, wo er vorher war. */
  onDanach?: (e: Event) => void;
}

/** Dieselbe Rückfrage überall, wo Angefangenes sonst wortlos verschwände: in Fenstern und beim Verlassen einer Seite. */
export function Verwerfen({ offen, text = "Du hast etwas eingegeben, aber noch nicht gespeichert.", onBleiben, onVerwerfen, speichern, titel, verwerfen = "Verwerfen", loeschen, onDanach }: Props) {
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
      <AlertDialogContent onCloseAutoFocus={onDanach}>
        <AlertDialogHeader>
          <AlertDialogTitle>{titel ?? (speichern?.wort === "Speichern" ? "Änderungen speichern?" : "Eingaben verwerfen?")}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Weiter bearbeiten</AlertDialogCancel>
          <AlertDialogAction
            variant={speichern ? "ghost" : loeschen ? "outline" : "destructive"}
            className={speichern && "text-destructive hover:text-destructive max-sm:-order-1"}
            onClick={() => {
              weg.current = true;
              onVerwerfen();
            }}
          >
            {verwerfen}
          </AlertDialogAction>
          {loeschen && (
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                weg.current = true;
                loeschen.tu();
              }}
            >
              {loeschen.wort}
            </AlertDialogAction>
          )}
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
