import { ALargeSmall, BookOpen, ChartGantt, Clapperboard, Database, Fan, GalleryHorizontalEnd, Globe, Handshake, House, Inbox, ListChecks, MapPinned, Menu, Network, Search, SearchCheck, Share2, Undo2, UserRound, UsersRound, Waypoints } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { NavLink, ScrollRestoration, useLocation, useNavigate, useNavigationType } from "react-router";
import { Aktualisieren, NeueFassung, WurdeAktualisiert } from "@/components/Aktualisieren";
import { Logo } from "@/components/Logo";
import { Mitschrift } from "@/components/Mitschrift";
import { NutzungHinweis } from "@/components/Nutzung";
import { SuchDialog } from "@/components/PersonenSuche";
import { Speicherampel, Speicherzeichen } from "@/components/Speicherampel";
import { VerbesserungVorschlagen } from "@/components/Verbesserung";
import { Wegleiste } from "@/components/Wegleiste";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { titelVon } from "@/model/titel";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { geheWeiter, stelleImVerlauf, WegKontext, type Weg } from "@/stand/weg";

/** Gemeinsamer Rahmen: am PC Seitenleiste links, am Handy Suche oben und Leiste unten. */
export function Rahmen({ children }: { children: ReactNode }) {
  const [sucheOffen, setzeSucheOffen] = useState(false);
  const navigiere = useNavigate();
  const { pathname } = useLocation();
  const { baum, zuletzt, hinweise, gast, drive } = useStand();
  const weg = useMitgeschriebenerWeg();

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

  const person = zuletzt[0] ?? startpersonId(baum);

  return (
    <WegKontext value={weg}>
      <Mitschrift />
      <div className="min-h-dvh lg:grid print:block lg:grid-cols-[min(17rem,22vw)_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh flex-col gap-2 border-r bg-leiste p-3 lg:flex print:hidden">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <Logo />
            <p className="min-w-0 font-serif text-2xl leading-tight font-semibold wrap-break-word">{titelVon(baum)}</p>
          </div>
          {drive?.geteiltVon && <p className="-mt-2 px-2 leading-snug text-muted-foreground">Gemeinsam mit {drive.geteiltVon}</p>}
          <Speicherampel className="shrink-0" />
          {/* Die Startseite hat selbst ein Suchfeld. Strg+K geht überall. */}
          {(gast || pathname !== "/") && (
            <Button
              variant="outline"
              className="justify-start border-input bg-card px-3 font-normal"
              onClick={() => setzeSucheOffen(true)}
            >
              <Search aria-hidden="true" />
              Schnellsuche
              <span className="ml-auto text-muted-foreground">Strg+K</span>
            </Button>
          )}
          <nav aria-label="Hauptmenü" className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-1 pointer-fine:gap-0">
            <Menuepunkt ziel="/" symbol={<House />}>Startseite</Menuepunkt>
            <Menuepunkt ziel="/baum" symbol={<Network />}>Stammbaum</Menuepunkt>
            {person && <Menuepunkt ziel={`/person/${person}`} aktivBei="/person" symbol={<UserRound />}>Person</Menuepunkt>}
            <Menuepunkt ziel="/personen" symbol={<UsersRound />}>Alle Personen</Menuepunkt>
            <Menuepunkt ziel="/verwandt" symbol={<Waypoints />}>Wie verwandt?</Menuepunkt>
            <Menuepunkt ziel="/faecher" symbol={<Fan />}>Fächer</Menuepunkt>
            <Menuepunkt ziel="/zeitleiste" symbol={<ChartGantt />}>Zeitleiste</Menuepunkt>
            <Menuepunkt ziel="/karte" symbol={<MapPinned />}>Karte der Orte</Menuepunkt>
            {!gast && <Menuepunkt ziel="/luecken" symbol={<SearchCheck />}>Lücken und Fehler</Menuepunkt>}
            {!gast && <Menuepunkt ziel="/wikitree" symbol={<Globe />}>WikiTree-Suche</Menuepunkt>}
            <Menuepunkt ziel="/buch" symbol={<BookOpen />}>Familienbuch</Menuepunkt>
            <Menuepunkt ziel="/diashow" symbol={<GalleryHorizontalEnd />}>Diashow</Menuepunkt>
            <Menuepunkt ziel="/film" symbol={<Clapperboard />}>Familienfilm</Menuepunkt>
            <Menuepunkt ziel="/kette" symbol={<Handshake />}>Händedruck-Kette</Menuepunkt>
            {!gast && !drive?.geteiltVon && <Menuepunkt ziel="/teilen" symbol={<Share2 />}>Familien-Link</Menuepunkt>}
            {drive && !drive.geteiltVon && <Menuepunkt ziel="/ergaenzungen" symbol={<Inbox />}>Ergänzungen{drive.ergaenzungen.neue > 0 && ` (${drive.ergaenzungen.neue} neu)`}</Menuepunkt>}
            {hinweise.length > 0 && (
              <Menuepunkt ziel="/pruefliste" symbol={<ListChecks />}>Prüfliste ({hinweise.length})</Menuepunkt>
            )}
            {!gast && <Menuepunkt ziel="/daten" symbol={<Database />}>Daten</Menuepunkt>}
            <Menuepunkt ziel="/anzeige" symbol={<ALargeSmall />}>Anzeige</Menuepunkt>
            <Aktualisieren variant="ghost" className="h-auto max-h-12 min-h-11 w-full flex-1 justify-start gap-3 rounded-lg px-3 has-[>svg]:px-3 text-base pointer-fine:min-h-8 [&_svg]:size-5" />
          </nav>
          <Speicherstatus className="shrink-0 px-2" />
          {/* Außerhalb des rollenden Menüs, damit er immer zu sehen ist. */}
          <VerbesserungVorschlagen className="shrink-0 border-input bg-card px-3" />
        </aside>

        <div className="flex min-w-0 flex-col pb-20 lg:pb-0 print:pb-0">
          <header className="sticky top-0 z-20 border-b bg-leiste px-3 py-2 lg:hidden print:hidden">
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="min-w-0 flex-1 justify-start border-input bg-card font-normal text-muted-foreground"
                onClick={() => setzeSucheOffen(true)}
              >
                <Search aria-hidden="true" />
                Person suchen
              </Button>
              <Speicherzeichen />
            </div>
            <div className="-mb-2"><Wegleiste /></div>
          </header>
          <div className="sticky top-0 z-20 border-b bg-background max-lg:hidden print:hidden"><Wegleiste /></div>
          <NeueFassung />
          <NutzungHinweis />
          <Speicherampel nurRot className="m-3 mb-0 lg:hidden print:hidden" />
          <Speicherstatus nurNachAenderung className="border-b bg-accent px-4 py-1 lg:hidden print:hidden" />
          <main className="flex flex-1 flex-col">{children}</main>
        </div>

        <nav
          aria-label="Hauptmenü"
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t bg-leiste pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
        >
          <Reiter ziel="/" symbol={<House />}>Start</Reiter>
          <Reiter ziel={person ? `/person/${person}` : "/"} aktivBei="/person" symbol={<UserRound />}>Person</Reiter>
          <Reiter ziel="/baum" symbol={<Network />}>Baum</Reiter>
          <Reiter ziel="/mehr" symbol={<Menu />}>Mehr</Reiter>
        </nav>

        <WurdeAktualisiert />
        <SuchDialog
          titel="Person suchen"
          hinweis="Vorname, Nachname, Rufname oder Geburtsname. Kleine Tippfehler machen nichts."
          offen={sucheOffen}
          onOffen={setzeSucheOffen}
          onWahl={(p) => void navigiere(`/person/${p.id}`)}
        />
        {/* Neue Seiten beginnen oben, beim Zurückgehen steht man wieder an derselben Stelle. */}
        <ScrollRestoration getKey={stelleImVerlauf} />
      </div>
    </WegKontext>
  );
}

const WEG = "weg";

/** Schreibt jeden Seitenwechsel mit. Übersteht das Neuladen, gilt aber nur für dieses Fenster. */
function useMitgeschriebenerWeg(): Weg {
  const { key, pathname, search } = useLocation();
  const art = useNavigationType();
  const halt = { schluessel: key, pfad: pathname + search };
  const [weg, setzeWeg] = useState<Weg>(() => {
    const alt = JSON.parse(sessionStorage.getItem(WEG) ?? "null") as Weg | null;
    return geheWeiter(alt ?? { halte: [], stelle: -1, spur: [] }, halt, "POP");
  });
  const jetzt = weg.halte[weg.stelle];
  if (jetzt?.schluessel !== halt.schluessel || jetzt.pfad !== halt.pfad) setzeWeg(geheWeiter(weg, halt, art));
  useEffect(() => sessionStorage.setItem(WEG, JSON.stringify(weg)), [weg]);
  return weg;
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
  return aktivBei === "/" ? pathname === "/" : pathname === aktivBei || pathname.startsWith(`${aktivBei}/`);
}

function Menuepunkt({ ziel, aktivBei, symbol, children }: PunktProps) {
  const aktiv = useAktiv(ziel, aktivBei);
  return (
    <NavLink
      to={ziel}
      aria-current={aktiv ? "page" : undefined}
      className={cn(
        // Bei wenig Höhe rücken die Punkte zusammen; mit dem Finger bedient bleiben sie 44 px hoch.
        "flex max-h-12 min-h-11 flex-1 items-center gap-3 rounded-lg px-3 pointer-fine:min-h-8 font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring [&_svg]:size-5",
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
        "flex min-h-16 kompakt:min-h-14 flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset [&_svg]:size-6",
        aktiv ? "border-primary font-semibold text-primary" : "text-muted-foreground",
      )}
    >
      {symbol}
      {children}
    </NavLink>
  );
}

/** Rückgängig nach jeder Änderung; dazu, wo man ist, wenn nichts gespeichert wird. */
export function Speicherstatus({ className, nurNachAenderung }: { className?: string; nurNachAenderung?: boolean }) {
  const { letzteAenderung, rueckgaengig, beispiel, gast, wechsle } = useStand();
  return (
    <div className={nurNachAenderung && !letzteAenderung ? undefined : className}>
      {/* Nur die Meldung vorlesen, nicht die Schaltflächen darunter. */}
      <div role="status">
        {letzteAenderung && (
          <div className="flex flex-wrap items-center gap-x-1">
            <span>{letzteAenderung} ·</span>
            <Button variant="link" className="h-11 px-1 underline" onClick={rueckgaengig}>
              <Undo2 aria-hidden="true" />
              Rückgängig
            </Button>
          </div>
        )}
      </div>
      {!nurNachAenderung && gast && (
        <>
          <p className="leading-snug text-muted-foreground">Du liest über einen Familien-Link. Ändern kann nur, wer den Stammbaum führt.</p>
          <Button variant="outline" className="mt-2 w-full border-input bg-card" onClick={wechsle}>Verlassen</Button>
        </>
      )}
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
