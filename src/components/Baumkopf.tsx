import { CircleQuestionMark, Search, Settings2 } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Baumumschalter } from "@/components/Baumumschalter";
import { SuchDialog } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import type { Baumform } from "@/lib/baumansicht";
import { schalteErklaerung, useErklaerung } from "@/lib/geraeteschalter";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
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

interface LeisteProps {
  aktiv: Baumform | "ganz";
  personId: string;
  /** Klein neben dem Umschalter; wird gekürzt, bevor die Knöpfe umbrechen. */
  titel: ReactNode;
  children?: ReactNode;
  erklaerung?: ReactNode;
}

/** Am Computer über allen drei Ansichten: alles in einer Zeile, die Zeichenerklärung nur auf Wunsch. Ihr Knopf bleibt am längsten beschriftet, weil ein Fragezeichen allein wenig sagt. */
export function Baumleiste({ aktiv, personId, titel, children, erklaerung }: LeisteProps) {
  const offen = useErklaerung();
  const id = useId();
  return (
    <div className="@container">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Baumumschalter aktiv={aktiv} personId={personId} />
        <div className="min-w-0 flex-[1_1_7rem]">{titel}</div>
        {children}
        {erklaerung && (
          <Button variant="outline" className={cn(LEISTENKNOPF, "aria-expanded:border-primary aria-expanded:bg-accent")} title="Zeichenerklärung" aria-expanded={offen} aria-controls={id} onClick={schalteErklaerung}>
            <CircleQuestionMark aria-hidden="true" /><span className="@max-[67rem]:sr-only">Zeichenerklärung</span>
          </Button>
        )}
      </div>
      {/* Auf dem Ausdruck steht sie immer. */}
      {erklaerung && <div id={id} className={cn("mt-2", !offen && "hidden print:block")}>{erklaerung}</div>}
    </div>
  );
}

/** Am Computer reicht der Name, dass es ein Stammbaum ist, sagt der Umschalter; auf dem Ausdruck steht alles. */
export function Baumtitel({ person }: { person: Person }) {
  const name = kurzName(person);
  return <h1 className="truncate text-xl font-semibold print:text-2xl" title={name}><span className="sr-only print:not-sr-only">Stammbaum von </span>{name}</h1>;
}

export const LEISTENKNOPF = "border-input bg-card print:hidden @max-6xl:px-3";
/** Ist wenig Platz, bleibt vom Knopf das Symbol, der Name erscheint beim Darüberfahren. */
export const BESCHRIFTUNG = "@max-6xl:sr-only";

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
