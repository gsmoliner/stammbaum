import { ALargeSmall, House, Menu, Network, Search, Settings, Undo2, UsersRound } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, ScrollRestoration, useLocation, useNavigate, useNavigationType } from "react-router";
import { Aktualisieren, NeueFassung, WurdeAktualisiert } from "@/components/Aktualisieren";
import { Logo } from "@/components/Logo";
import { useMenuegruppen } from "@/components/menue";
import { Mitschrift } from "@/components/Mitschrift";
import { NutzungHinweis } from "@/components/Nutzung";
import { SuchDialog } from "@/components/PersonenSuche";
import { Speicherampel, Speicherzeichen } from "@/components/Speicherampel";
import { VerbesserungVorschlagen } from "@/components/Verbesserung";
import { Wegleiste } from "@/components/Wegleiste";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { titelVon } from "@/model/titel";
import { useStand } from "@/stand/kontext";
import { geheWeiter, stelleImVerlauf, WegKontext, type Weg } from "@/stand/weg";

/** Gemeinsamer Rahmen: am PC Seitenleiste links, am Handy Suche oben und Leiste unten. */
export function Rahmen({ children }: { children: ReactNode }) {
  const [sucheOffen, setzeSucheOffen] = useState(false);
  const navigiere = useNavigate();
  const { pathname } = useLocation();
  const { baum, gast, drive } = useStand();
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
          <Seitenmenue />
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
          <Reiter ziel="/baum" symbol={<Network />}>Baum</Reiter>
          <Reiter ziel="/personen" aktivBei={PERSONEN} symbol={<UsersRound />}>Personen</Reiter>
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

// Seiten, die zu einem Menüpunkt gehören, auch wenn sie anders heißen.
const PERSONEN = ["/personen", "/person"];
const EINSTELLUNGEN = ["/einstellungen", "/anzeige", "/verlauf", "/bearbeiter", "/einlesen", "/zurueckspielen", "/auswertung"];

/** Am PC: Die wichtigsten Punkte stehen oben fest, die Einstellungen unten, dazwischen rollen die Gruppen. */
function Seitenmenue() {
  const id = useId();
  const { gast } = useStand();
  const gruppen = useMenuegruppen();
  return (
    // Als Maß für `niedrig`: Bleibt zu wenig Höhe, rollt das ganze Menü statt nur der Mitte.
    <nav aria-label="Hauptmenü" className="@container-[size] -mx-1 min-h-0 flex-1">
      <div className="flex h-full flex-col niedrig:overflow-y-auto">
        <div className="shrink-0 border-b px-1 py-1">
          <Menuepunkt ziel="/" symbol={<House />}>Startseite</Menuepunkt>
          <Menuepunkt ziel="/baum" symbol={<Network />}>Stammbaum</Menuepunkt>
          <Menuepunkt ziel="/personen" aktivBei={PERSONEN} symbol={<UsersRound />}>Alle Personen</Menuepunkt>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-1 niedrig:flex-none niedrig:overflow-visible">
          {gruppen.map(({ titel, punkte }, i) => (
            <div key={titel} role="group" aria-labelledby={`${id}-${i}`}>
              <p id={`${id}-${i}`} className="px-3 pt-1 leading-tight font-semibold text-muted-foreground">{titel}</p>
              {punkte.map((p) => <Menuepunkt key={p.ziel} ziel={p.ziel} symbol={p.symbol}>{p.name}</Menuepunkt>)}
            </div>
          ))}
        </div>
        <div className="shrink-0 border-t px-1 py-1">
          {gast ? (
            <>
              <Menuepunkt ziel="/anzeige" symbol={<ALargeSmall />}>Anzeige</Menuepunkt>
              <Aktualisieren variant="ghost" className="h-auto min-h-11 w-full justify-start gap-3 rounded-lg px-3 text-base has-[>svg]:px-3 pointer-fine:min-h-8 [&_svg]:size-5" />
            </>
          ) : (
            <Menuepunkt ziel="/einstellungen" aktivBei={EINSTELLUNGEN} symbol={<Settings />}>Einstellungen</Menuepunkt>
          )}
        </div>
      </div>
    </nav>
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
  /** Pfadanfänge, bei denen der Punkt hervorgehoben ist, falls sie vom Ziel abweichen. */
  aktivBei?: readonly string[];
  symbol: ReactNode;
  children: ReactNode;
}

function useAktiv(ziel: string, aktivBei: readonly string[] = [ziel]): boolean {
  const { pathname } = useLocation();
  return aktivBei.some((anfang) => pathname === anfang || (anfang !== "/" && pathname.startsWith(`${anfang}/`)));
}

function Menuepunkt({ ziel, aktivBei, symbol, children }: PunktProps) {
  const aktiv = useAktiv(ziel, aktivBei);
  return (
    <Link
      to={ziel}
      aria-current={aktiv ? "page" : undefined}
      className={cn(
        // Mit der Maus genügen 32 px; mit dem Finger bedient bleiben es 44 px.
        "flex min-h-11 items-center gap-3 rounded-lg px-3 pointer-fine:min-h-[max(32px,1.9rem)] font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring [&_svg]:size-5",
        aktiv && "bg-primary text-primary-foreground hover:bg-primary",
      )}
    >
      {symbol}
      {children}
    </Link>
  );
}

function Reiter({ ziel, aktivBei, symbol, children }: PunktProps) {
  const aktiv = useAktiv(ziel, aktivBei);
  return (
    <Link
      to={ziel}
      aria-current={aktiv ? "page" : undefined}
      className={cn(
        "flex min-h-16 kompakt:min-h-14 flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset [&_svg]:size-6",
        aktiv ? "border-primary font-semibold text-primary" : "text-muted-foreground",
      )}
    >
      {symbol}
      {children}
    </Link>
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
