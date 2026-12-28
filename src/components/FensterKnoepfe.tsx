import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  /** „Hinzufügen“ für Neues, „Speichern“ für Änderungen, „Abschicken“ für Gäste. */
  wort: string;
  onAbbrechen: () => void;
  /** Ohne Angabe sendet der Knopf das Formular ab. */
  onTu?: () => void;
  gesperrt?: boolean;
  loeschend?: boolean;
  abbrechen?: string;
  /** Weitere Knöpfe daneben. */
  children?: ReactNode;
}

/** Die Knöpfe unten in jedem Fenster zum Eintragen, überall gleich. */
export function FensterKnoepfe({ wort, onAbbrechen, onTu, gesperrt, loeschend, abbrechen = "Abbrechen", children }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type={onTu ? "button" : "submit"} size="lg" variant={loeschend ? "destructive" : "default"} disabled={gesperrt} onClick={onTu}>{wort}</Button>
      <Button type="button" size="lg" variant="outline" onClick={onAbbrechen}>{abbrechen}</Button>
      {children}
    </div>
  );
}
