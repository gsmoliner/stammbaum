import { useRef } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Props {
  offen: boolean;
  text?: string;
  onBleiben: () => void;
  onVerwerfen: () => void;
}

/** Dieselbe Rückfrage überall, wo Angefangenes sonst wortlos verschwände: in Fenstern und beim Verlassen einer Seite. */
export function Verwerfen({ offen, text = "Du hast etwas eingegeben, aber noch nicht gespeichert.", onBleiben, onVerwerfen }: Props) {
  // Auch „Verwerfen“ schließt die Frage. Das darf nicht als „Bleiben“ gelten.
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
          <AlertDialogTitle>Eingaben verwerfen?</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Weiter bearbeiten</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              weg.current = true;
              onVerwerfen();
            }}
          >
            Verwerfen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
