import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useFensterschutz } from "@/lib/fensterschutz";

interface Props {
  /** „Hinzufügen“ für Neues, „Speichern“ für Änderungen, „Abschicken“ für Gäste. */
  wort: string;
  onAbbrechen: () => void;
  gesperrt?: boolean;
  loeschend?: boolean;
  abbrechen?: string;
  /** Weitere Knöpfe daneben. */
  children?: ReactNode;
}

/** Die Knöpfe unten in jedem Fenster zum Eintragen, überall gleich. Gehört ins `<form>`; „Abbrechen“ fragt nach wie Kreuz und Esc. */
export function FensterKnoepfe({ wort, onAbbrechen, gesperrt, loeschend, abbrechen = "Abbrechen", children }: Props) {
  const schuetze = useFensterschutz();
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" size="lg" variant={loeschend ? "destructive" : "default"} disabled={gesperrt}>{wort}</Button>
      <Button type="button" size="lg" variant="outline" onClick={() => schuetze(onAbbrechen)}>{abbrechen}</Button>
      {children}
    </div>
  );
}
