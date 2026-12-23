import { BookOpen, ChartGantt, Database, Fan, GalleryHorizontalEnd, House, Inbox, ListChecks, MapPinned, Menu, Network, Search, SearchCheck, Share2, Undo2, UserRound, UsersRound, Waypoints } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { NavLink, ScrollRestoration, useLocation, useNavigate, useNavigationType } from "react-router";
import { SuchDialog } from "@/components/PersonenSuche";
import { Wegleiste } from "@/components/Wegleiste";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { geheWeiter, stelleImVerlauf, WegKontext, type Weg } from "@/stand/weg";

/** Gemeinsamer Rahmen: am PC Seitenleiste links, am Handy Suche oben und Leiste unten. */
export function Rahmen({ children }: { children: ReactNode }) {
  const [sucheOffen, setzeSucheOffen] = useState(false);
  const navigiere = useNavigate();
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
      <div className="min-h-dvh lg:grid print:block lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-leiste p-4 lg:flex print:hidden">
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
          <nav aria-label="Hauptmenü" className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-1">
            <Menuepunkt ziel="/" symbol={<House />}>Startseite</Menuepunkt>
            <Menuepunkt ziel="/baum" symbol={<Network />}>Stammbaum</Menuepunkt>
            {person && <Menuepunkt ziel={`/person/${person}`} aktivBei="/person" symbol={<UserRound />}>Person</Menuepunkt>}
            <Menuepunkt ziel="/personen" symbol={<UsersRound />}>Alle Personen</Menuepunkt>
            <Menuepunkt ziel="/verwandt" symbol={<Waypoints />}>Wie verwandt?</Menuepunkt>
            <Menuepunkt ziel="/faecher" symbol={<Fan />}>Fächer</Menuepunkt>
            <Menuepunkt ziel="/zeitleiste" symbol={<ChartGantt />}>Zeitleiste</Menuepunkt>
            <Menuepunkt ziel="/karte" symbol={<MapPinned />}>Karte der Orte</Menuepunkt>
            {!gast && <Menuepunkt ziel="/luecken" symbol={<SearchCheck />}>Lücken und Fehler</Menuepunkt>}
            <Menuepunkt ziel="/buch" symbol={<BookOpen />}>Familienbuch</Menuepunkt>
            <Menuepunkt ziel="/diashow" symbol={<GalleryHorizontalEnd />}>Diashow</Menuepunkt>
            {!gast && <Menuepunkt ziel="/teilen" symbol={<Share2 />}>Familien-Link</Menuepunkt>}
            {drive && <Menuepunkt ziel="/ergaenzungen" symbol={<Inbox />}>Ergänzungen{drive.ergaenzungen.neue > 0 && ` (${drive.ergaenzungen.neue} neu)`}</Menuepunkt>}
            {hinweise.length > 0 && (
              <Menuepunkt ziel="/pruefliste" symbol={<ListChecks />}>Prüfliste ({hinweise.length})</Menuepunkt>
            )}
            {!gast && <Menuepunkt ziel="/daten" symbol={<Database />}>Daten</Menuepunkt>}
          </nav>
          <Speicherstatus className="shrink-0 px-2" />
        </aside>

        <div className="flex min-w-0 flex-col pb-20 lg:pb-0 print:pb-0">
          <header className="sticky top-0 z-20 border-b bg-leiste px-3 py-2 lg:hidden print:hidden">
            <Button
              variant="outline"
              className="w-full justify-start border-input bg-card font-normal text-muted-foreground"
              onClick={() => setzeSucheOffen(true)}
            >
              <Search aria-hidden="true" />
              Person suchen
            </Button>
            <div className="-mb-2"><Wegleiste /></div>
          </header>
          <div className="sticky top-0 z-20 border-b bg-background max-lg:hidden print:hidden"><Wegleiste /></div>
          <Speicherstatus nurNachAenderung className="border-b bg-accent px-4 py-1 lg:hidden print:hidden" />
          <main className="flex flex-1 flex-col">{children}</main>
        </div>

        <nav
          aria-label="Hauptmenü"
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t bg-leiste pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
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

interface Meldung {
  text: string;
  dringend?: boolean;
  knopf?: { text: string; tu: () => void };
}

/** Was der Nutzer über das Speichern wissen muss: zuerst dieser Browser, dann Google Drive. */
function useSpeichermeldung(): Meldung | undefined {
  const { beispiel, gast, speicherstand, speichereNochmal, drive } = useStand();
  const { pathname } = useLocation();
  if (beispiel || gast) return undefined;
  const nochmal = { text: "Erneut versuchen", tu: speichereNochmal };
  if (speicherstand === "fehler") return { text: "Nicht gespeichert.", dringend: true, knopf: nochmal };
  if (speicherstand !== "gespeichert" || drive?.stand === "speichert") return { text: "Wird gespeichert …" };
  switch (drive?.stand) {
    case "gespeichert":
      return { text: "Gespeichert in Google Drive." };
    case "verbindet":
      return { text: "Verbinde mit Google …" };
    case "fehler":
      return { text: "Google Drive nicht erreichbar. Wird später gespeichert.", dringend: true, knopf: nochmal };
    default:
      return {
        text: "Nur in diesem Browser gespeichert.",
        dringend: !!drive?.email,
        // Beim Verbinden kann eine neuere Fassung kommen; ein offenes Formular ginge dabei verloren.
        ...(drive &&
          !pathname.endsWith("/bearbeiten") && {
            knopf: { text: drive.email ? "Wieder verbinden" : "In Google Drive speichern", tu: drive.verbinde },
          }),
      };
  }
}

export function Speicherstatus({ className, nurNachAenderung }: { className?: string; nurNachAenderung?: boolean }) {
  const { letzteAenderung, rueckgaengig, beispiel, gast, wechsle, drive } = useStand();
  const meldung = useSpeichermeldung();
  const zeigeMeldung = meldung && (!nurNachAenderung || meldung.dringend);
  const leer = nurNachAenderung && !letzteAenderung && !zeigeMeldung && !drive?.fehler;
  return (
    <div className={leer ? undefined : className}>
      {/* Nur die Meldungen vorlesen, nicht die Schaltfläche darunter. */}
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
        {drive?.fehler && <p className="py-1 leading-snug font-medium text-destructive">{drive.fehler}</p>}
        {zeigeMeldung && (
          <div className="flex flex-wrap items-center gap-x-2 leading-snug">
            <span className={meldung.dringend ? "font-medium" : "text-muted-foreground"}>{meldung.text}</span>
            {meldung.knopf && (
              <Button variant="link" className="h-11 px-0 underline" onClick={meldung.knopf.tu}>{meldung.knopf.text}</Button>
            )}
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
