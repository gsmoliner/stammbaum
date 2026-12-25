import { Search, Settings2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Baumumschalter } from "@/components/Baumumschalter";
import { SuchDialog } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import type { Person } from "@/model/typen";

/** Am Handy über der ganzen Oberfläche bis auf die Reiter unten, sonst bliebe für das Bild nur ein Drittel. */
export const VOLLBILD =
  "fixed inset-x-0 top-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] z-30 flex flex-col bg-background kompakt:bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] kompakt:[--details-unten:calc(3.5rem+env(safe-area-inset-bottom))]";

interface KopfProps {
  aktiv: "baum" | "ganz";
  personId: string;
  titel: string;
  onSuche: (p: Person) => void;
  /** Einstellungen, klappen über dem Bild auf. */
  children: ReactNode;
}

/** Am Handy über beiden Bäumen dieselbe Zeile: Umschalter, Suche, Einstellungen. */
export function Baumkopf({ aktiv, personId, titel, onSuche, children }: KopfProps) {
  const [offen, setzeOffen] = useState(false);
  return (
    <div className="relative z-10 flex items-center border-b bg-leiste pb-1.5 pr-1 pl-2 pt-[calc(0.375rem+env(safe-area-inset-top))]">
      <h1 className="sr-only">{titel}</h1>
      <Baumumschalter aktiv={aktiv} personId={personId} className="mr-auto min-w-0" />
      <Baumsuche
        nurSymbol
        onWahl={(p) => {
          setzeOffen(false);
          onSuche(p);
        }}
      />
      <Button variant="ghost" size="icon" className="shrink-0 aria-expanded:text-primary" aria-label="Einstellungen und Zeichenerklärung" aria-expanded={offen} onClick={() => setzeOffen(!offen)}><Settings2 /></Button>
      {offen && (
        <div className="absolute inset-x-0 top-full flex max-h-[65dvh] flex-wrap items-center gap-x-4 gap-y-3 overflow-y-auto border-b bg-card p-3 shadow-md">{children}</div>
      )}
    </div>
  );
}

/** Bleibt im Stammbaum, anders als die Schnellsuche, die zur Personenkarte führt. */
export function Baumsuche({ onWahl, nurSymbol }: { onWahl: (p: Person) => void; nurSymbol?: boolean }) {
  const [offen, setzeOffen] = useState(false);
  return (
    <>
      <Button
        variant={nurSymbol ? "ghost" : "outline"}
        size={nurSymbol ? "icon" : "default"}
        aria-label={nurSymbol ? "Im Baum suchen" : undefined}
        className={nurSymbol ? "shrink-0" : "border-input bg-card print:hidden"}
        onClick={() => setzeOffen(true)}
      >
        <Search aria-hidden="true" />
        {!nurSymbol && "Im Baum suchen"}
      </Button>
      <SuchDialog titel="Im Baum suchen" hinweis="Vorname, Nachname, Rufname oder Geburtsname." offen={offen} onOffen={setzeOffen} onWahl={onWahl} />
    </>
  );
}
