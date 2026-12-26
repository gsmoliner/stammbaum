import { UserRound } from "lucide-react";
import { useState } from "react";
import { SuchDialog } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import type { Person } from "@/model/typen";

/** Schaltfläche „Andere Person“ samt Suche, für Ansichten zu einer einzelnen Person. */
export function Personenwahl({ onWahl, text = "Andere Person", nurSymbol, ohne }: { onWahl: (p: Person) => void; text?: string; nurSymbol?: boolean; ohne?: readonly string[] }) {
  const [offen, setzeOffen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size={nurSymbol ? "icon" : "default"} aria-label={nurSymbol ? text : undefined} className="shrink-0 border-input bg-card print:hidden" onClick={() => setzeOffen(true)}>
        <UserRound aria-hidden="true" />
        {!nurSymbol && text}
      </Button>
      <SuchDialog titel="Person wählen" hinweis="Vorname, Nachname, Rufname oder Geburtsname." offen={offen} onOffen={setzeOffen} ohne={ohne} onWahl={onWahl} />
    </>
  );
}
