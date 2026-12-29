import { CircleQuestionMark, Search, Settings2 } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Ausgangsperson } from "@/components/Baumteile";
import { LetzteAenderung } from "@/components/LetzteAenderung";
import { Baumumschalter } from "@/components/Baumumschalter";
import { SuchDialog } from "@/components/PersonenSuche";
import { Speicherampel } from "@/components/Speicherampel";
import { Button } from "@/components/ui/button";
import type { Baumform } from "@/lib/baumansicht";
import { schalteErklaerung, useErklaerung } from "@/lib/geraeteschalter";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import type { Person } from "@/model/typen";

/** Am Handy über der ganzen Oberfläche bis auf die Reiter unten, sonst bliebe für das Bild nur ein Drittel. */
export const VOLLBILD =
  "fixed inset-x-0 top-0 bottom-(--reiter) z-30 flex flex-col bg-background kompakt:[--details-unten:calc(3.5rem+env(safe-area-inset-bottom))]";

interface KopfProps {
  aktiv: "baum" | "ganz";
  /** Die ausgewählte Person. */
  person: Person;
  titel: string;
  onSuche: (p: Person) => void;
  /** Einstellungen, klappen über dem Bild auf. */
  children: ReactNode;
}

/** Am Handy über beiden Bäumen dasselbe: Umschalter, Suche, Einstellungen, darunter, wer ausgewählt ist. */
export function Baumkopf({ aktiv, person, titel, onSuche, children }: KopfProps) {
  const [offen, setzeOffen] = useState(false);
  useEffect(() => {
    if (!offen) return;
    const taste = (e: KeyboardEvent) => e.key === "Escape" && setzeOffen(false);
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [offen]);
  return (
    <div className="relative z-10">
      {/* Ein Tippen daneben schließt die Einstellungen, statt im Bild etwas auszuwählen. */}
      {offen && <div aria-hidden="true" className="fixed inset-x-0 top-0 bottom-(--reiter) z-10" onClick={() => setzeOffen(false)} />}
      <div className="relative z-10 flex items-center border-b bg-leiste pb-1.5 pr-1 pl-2 pt-[calc(0.375rem+env(safe-area-inset-top))]">
        <h1 className="sr-only">{titel}</h1>
        <Baumumschalter aktiv={aktiv} personId={person.id} className="mr-auto min-w-0" />
        <Baumsuche
          nurSymbol
          ohne={[person.id]}
          onWahl={(p) => {
            setzeOffen(false);
            onSuche(p);
          }}
        />
        <Button variant="ghost" size="icon" className="shrink-0 aria-expanded:text-primary" aria-label="Einstellungen und Zeichenerklärung" aria-expanded={offen} onClick={() => setzeOffen(!offen)}><Settings2 /></Button>
        {offen && (
          <div className="absolute inset-x-0 top-full z-10 flex max-h-[65dvh] flex-wrap items-center gap-x-4 gap-y-3 overflow-y-auto border-b bg-card p-3 shadow-md">{children}</div>
        )}
      </div>
      <p data-auswahl="" className="flex items-center gap-1.5 border-b bg-leiste px-2 py-1 leading-tight whitespace-nowrap">
        Ausgewählt <Ausgangsperson person={person} className="min-w-0 truncate" />
      </p>
      {/* Das Bild liegt über der Kopfzeile der App, darum stehen beide hier noch einmal. */}
      <Speicherampel leiste />
      <LetzteAenderung inLeiste className="border-b bg-accent pl-2" />
    </div>
  );
}

interface LeisteProps {
  aktiv: Baumform | "ganz";
  /** Die ausgewählte Person steht in jeder Ansicht an derselben Stelle neben dem Umschalter. */
  person: Person;
  /** Von wem der Stammbaum ausgeht, für Überschrift und Ausdruck; ohne Angabe von der ausgewählten. */
  mitte?: Person;
  /** Anzahl der Personen, nur im ganzen Stammbaum. */
  zahl?: string;
  children?: ReactNode;
  erklaerung?: ReactNode;
  className?: string;
}

/** Am Computer über allen drei Ansichten: alles in einer Zeile, die Zeichenerklärung nur auf Wunsch. */
export function Baumleiste({ aktiv, person, mitte = person, zahl, children, erklaerung, className }: LeisteProps) {
  const offen = useErklaerung();
  const id = useId();
  return (
    <div data-baumleiste="" data-voll={aktiv === "ganz" ? "" : undefined} className={cn("@container", className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 flach:gap-x-2">
        <Baumumschalter aktiv={aktiv} personId={person.id} />
        <Titel person={person} zahl={zahl} ganz={aktiv === "ganz"} wort="Ausgewählt" mitte={mitte} />
        {children}
        {erklaerung && (
          <Button variant="outline" className={cn(LEISTENKNOPF, "px-3 aria-expanded:border-primary aria-expanded:bg-accent")} aria-label="Zeichenerklärung" title="Zeichenerklärung" aria-expanded={offen} aria-controls={id} onClick={schalteErklaerung}>
            <CircleQuestionMark aria-hidden="true" />
          </Button>
        )}
      </div>
      {/* Auf dem Ausdruck steht sie immer. */}
      {erklaerung && <div id={id} className={cn("mt-2", !offen && "hidden print:block")}>{erklaerung}</div>}
    </div>
  );
}

/**
 * „von [Name]“ oder, über den Stammbäumen, „Ausgewählt [Name]“, je nach Platz mit Anzahl, nur mit Namen oder nur mit erstem Vornamen. Vorgelesen und gedruckt wird immer
 * der ganze Name.
 */
export function Titel({ person, zahl, ganz, vor = "Stammbaum", wort, mitte = person, className }: {
  person: Person; zahl?: string; ganz?: boolean; vor?: string; wort?: string; mitte?: Person; className?: string;
}) {
  const name = kurzName(person);
  const kurz = kurzName({ ...person, vorname: person.vorname.split(" ")[0]! });
  const platz = useRef<HTMLDivElement>(null);
  const mitZahl = useRef<HTMLSpanElement>(null);
  const ohneZahl = useRef<HTMLSpanElement>(null);
  const [stufe, setzeStufe] = useState<"zahl" | "name" | "kurz">("name");
  useLayoutEffect(() => {
    const miss = () => {
      const breite = platz.current!.clientWidth;
      setzeStufe(mitZahl.current && mitZahl.current.offsetWidth <= breite ? "zahl" : ohneZahl.current!.offsetWidth <= breite ? "name" : "kurz");
    };
    miss();
    const waechter = new ResizeObserver(miss);
    // Auch die Schrift kann später kommen und breiter sein.
    for (const teil of [platz, ohneZahl]) waechter.observe(teil.current!);
    return () => waechter.disconnect();
  }, [name, zahl]);

  const sichtbar = (
    <>
      {/* Wird es eng, geht der Name vor; das Wort steht dann noch im Hinweis beim Darüberfahren. */}
      <span className={wort && stufe === "kurz" ? "sr-only" : undefined}>{wort ?? "von"}</span> <Ausgangsperson person={person} text={stufe === "kurz" ? kurz : undefined} className="min-w-0 truncate print:bg-transparent print:p-0 print:text-foreground" />
    </>
  );
  const zeile = "flex items-center gap-1.5 whitespace-nowrap";
  return (
    <div ref={platz} className={cn("relative min-w-0 flex-[1_1_7rem]", className)}>
      {ganz ? (
        <>
          <h1 className="sr-only">Ganzer Stammbaum</h1>
          <p data-auswahl="" className={zeile} title={`${wort} ${name}${zahl ? ` · ${zahl}` : ""}`}>
            {sichtbar}
            {zahl && <span className={stufe === "zahl" ? undefined : "sr-only"}>· {zahl}</span>}
          </p>
        </>
      ) : wort ? (
        <>
          <h1 className="sr-only print:not-sr-only print:text-2xl">{vor} von {kurzName(mitte)}</h1>
          <p data-auswahl="" className={cn(zeile, "print:hidden")} title={`${wort} ${name}`}>{sichtbar}</p>
        </>
      ) : (
        <h1 className={cn(zeile, "font-sans text-base font-normal print:text-2xl")} title={name}>
          <span className="sr-only print:not-sr-only">{vor} </span>{sichtbar}
        </h1>
      )}
      {/* Unsichtbar zum Messen: So breit wären die längeren Fassungen. */}
      <div aria-hidden="true" className="invisible absolute inset-0 overflow-hidden print:hidden">
        <span ref={ohneZahl} className={cn(zeile, "absolute")}>{wort ?? "von"} <Ausgangsperson person={person} /></span>
        {zahl && <span ref={mitZahl} className={cn(zeile, "absolute")}>{wort ?? "von"} <Ausgangsperson person={person} /> <span>· {zahl}</span></span>}
      </div>
    </div>
  );
}

export const LEISTENKNOPF = "border-input bg-card schlank:h-9 print:hidden eng:px-3";
/** Ist wenig Platz, bleibt vom Knopf das Symbol, der Name erscheint beim Darüberfahren. */
export const BESCHRIFTUNG = "eng:sr-only";

/** Bleibt im Stammbaum, anders als „Person suchen“, das zur Personenkarte führt. */
export function Baumsuche({ onWahl, nurSymbol, ohne }: { onWahl: (p: Person) => void; nurSymbol?: boolean; ohne?: readonly string[] }) {
  const [offen, setzeOffen] = useState(false);
  return (
    <>
      <Button
        variant={nurSymbol ? "ghost" : "outline"}
        size={nurSymbol ? "icon" : "default"}
        aria-label={nurSymbol ? "Im Baum suchen" : undefined}
        title={nurSymbol ? undefined : "Im Baum suchen"}
        className={nurSymbol ? "shrink-0" : "border-input bg-card schlank:h-9 print:hidden eng:px-3"}
        onClick={() => setzeOffen(true)}
      >
        <Search aria-hidden="true" />
        {!nurSymbol && <span className="eng:sr-only">Im Baum suchen</span>}
      </Button>
      <SuchDialog titel="Im Baum suchen" hinweis="Vorname, Nachname, Rufname oder Geburtsname." offen={offen} onOffen={setzeOffen} ohne={ohne} onWahl={onWahl} />
    </>
  );
}
