import { Database, House, ListChecks, Menu, Network, Search, Undo2, UserRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useNavigate, useLocation } from "react-router";
import { SuchDialog } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GEPLANT } from "@/lib/geplant";
import { useStand } from "@/stand/kontext";

/** Gemeinsamer Rahmen: am PC Seitenleiste links, am Handy Suche oben und Leiste unten. */
export function Rahmen({ children }: { children: ReactNode }) {
  const [sucheOffen, setzeSucheOffen] = useState(false);
  const navigiere = useNavigate();
  const { pathname } = useLocation();
  const { baum, zuletzt, hinweise } = useStand();

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setzeSucheOffen(true);
      }
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);

  // Eine neue Seite beginnt oben, sonst landet man mitten in der nächsten Lebensgeschichte.
  useEffect(() => {
    // Klammern nötig: Neuere Browser liefern hier ein Promise, das React für eine Aufräumfunktion hielte.
    void window.scrollTo(0, 0);
  }, [pathname]);

  const person = zuletzt[0] ?? baum.meta.stammpersonId ?? Object.keys(baum.personen)[0];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r bg-leiste p-4 lg:flex">
        <p className="px-2 pt-2 font-serif text-2xl leading-tight font-semibold">{baum.meta.titel}</p>
        <Button
          variant="outline"
          className="justify-start border-input bg-card px-3 font-normal"
          onClick={() => setzeSucheOffen(true)}
        >
          <Search aria-hidden="true" />
          Schnellsuche
          <span className="ml-auto text-muted-foreground">Strg+K</span>
        </Button>
        <nav aria-label="Hauptmenü" className="flex flex-col gap-1">
          <Menuepunkt ziel="/" symbol={<House />}>Startseite</Menuepunkt>
          <Menuepunkt ziel="/baum" symbol={<Network />}>Stammbaum</Menuepunkt>
          {person && <Menuepunkt ziel={`/person/${person}`} aktivBei="/person" symbol={<UserRound />}>Person</Menuepunkt>}
          {hinweise.length > 0 && (
            <Menuepunkt ziel="/pruefliste" symbol={<ListChecks />}>Prüfliste ({hinweise.length})</Menuepunkt>
          )}
          <Menuepunkt ziel="/daten" symbol={<Database />}>Daten</Menuepunkt>
        </nav>
        <Geplantes />
        <Speicherstatus className="mt-auto px-2" />
      </aside>

      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 border-b bg-leiste px-3 py-2 lg:hidden">
          <Button
            variant="outline"
            className="w-full justify-start border-input bg-card font-normal text-muted-foreground"
            onClick={() => setzeSucheOffen(true)}
          >
            <Search aria-hidden="true" />
            Person suchen
          </Button>
        </header>
        <Speicherstatus nurNachAenderung className="border-b bg-accent px-4 py-1 lg:hidden" />
        <main className="flex flex-1 flex-col">{children}</main>
      </div>

      <nav
        aria-label="Hauptmenü"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t bg-leiste pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <Reiter ziel="/" symbol={<Search />}>Suchen</Reiter>
        <Reiter ziel={person ? `/person/${person}` : "/"} aktivBei="/person" symbol={<UserRound />}>Person</Reiter>
        <Reiter ziel="/baum" symbol={<Network />}>Baum</Reiter>
        <Reiter ziel="/mehr" symbol={<Menu />}>Mehr</Reiter>
      </nav>

      <SuchDialog
        titel="Person suchen"
        hinweis="Vorname, Nachname, Rufname oder Geburtsname. Kleine Tippfehler machen nichts."
        offen={sucheOffen}
        onOffen={setzeSucheOffen}
        onWahl={(p) => void navigiere(`/person/${p.id}`)}
      />
    </div>
  );
}

interface PunktProps {
  ziel: string;
  /** Pfadanfang, bei dem der Punkt hervorgehoben ist, falls er vom Ziel abweicht. */
  aktivBei?: string;
  symbol: ReactNode;
  children: ReactNode;
}

function useAktiv(ziel: string, aktivBei = ziel): boolean {
  const { pathname } = useLocation();
  return aktivBei === "/" ? pathname === "/" : pathname.startsWith(aktivBei);
}

function Menuepunkt({ ziel, aktivBei, symbol, children }: PunktProps) {
  const aktiv = useAktiv(ziel, aktivBei);
  return (
    <NavLink
      to={ziel}
      aria-current={aktiv ? "page" : undefined}
      className={cn(
        "flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring [&_svg]:size-5",
        aktiv && "bg-primary text-primary-foreground hover:bg-primary",
      )}
    >
      {symbol}
      {children}
    </NavLink>
  );
}

function Reiter({ ziel, aktivBei, symbol, children }: PunktProps) {
  const aktiv = useAktiv(ziel, aktivBei);
  return (
    <NavLink
      to={ziel}
      aria-current={aktiv ? "page" : undefined}
      className={cn(
        "flex min-h-16 flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset [&_svg]:size-6",
        aktiv ? "border-primary font-semibold text-primary" : "text-muted-foreground",
      )}
    >
      {symbol}
      {children}
    </NavLink>
  );
}

export function Geplantes() {
  return (
    <div className="px-3">
      <h2 className="font-sans font-semibold text-muted-foreground">Folgt später</h2>
      <ul className="mt-1 text-muted-foreground">
        {GEPLANT.map((name) => (
          <li key={name} className="py-1">{name}</li>
        ))}
      </ul>
    </div>
  );
}

export function Speicherstatus({ className, nurNachAenderung }: { className?: string; nurNachAenderung?: boolean }) {
  const { letzteAenderung, rueckgaengig, beispiel, wechsle, speicherstand, speichereNochmal } = useStand();
  const fehler = speicherstand === "fehler";
  const leer = nurNachAenderung && !letzteAenderung && !fehler;
  return (
    <div className={leer ? undefined : className}>
      {/* Nur die Meldungen vorlesen, nicht die Schaltfläche darunter. */}
      <div role="status">
        {fehler && (
          <div className="flex flex-wrap items-center gap-x-1 font-medium text-destructive">
            <span>Nicht gespeichert ·</span>
            <Button variant="link" className="h-11 px-1 text-destructive underline" onClick={speichereNochmal}>
              Erneut versuchen
            </Button>
          </div>
        )}
        {letzteAenderung && (
          <div className="flex flex-wrap items-center gap-x-1">
            <span>{letzteAenderung} ·</span>
            <Button variant="link" className="h-11 px-1 underline" onClick={rueckgaengig}>
              <Undo2 aria-hidden="true" />
              Rückgängig
            </Button>
          </div>
        )}
        {!nurNachAenderung && !beispiel && !fehler && (
          <p className="leading-snug text-muted-foreground">
            {speicherstand === "gespeichert" ? "Gespeichert, vorerst nur in diesem Browser." : "Wird gespeichert …"}
          </p>
        )}
      </div>
      {!nurNachAenderung && beispiel && (
        <>
          <p className="leading-snug text-muted-foreground">
            Beispiel mit erfundenen Daten. Änderungen werden nicht gespeichert.
          </p>
          <Button variant="outline" className="mt-2 w-full border-input bg-card" onClick={wechsle}>Beispiel beenden</Button>
        </>
      )}
    </div>
  );
}
