import { ALargeSmall, ChevronDown, House, Menu, Network, Search, Settings, UsersRound } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, ScrollRestoration, useLocation, useNavigate, useNavigationType } from "react-router";
import { Aktualisieren, NeueFassung, WurdeAktualisiert } from "@/components/Aktualisieren";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { LetzteAenderung } from "@/components/LetzteAenderung";
import { Logo } from "@/components/Logo";
import { BAUM, gehoertZu, PERSONEN, START, useMenuegruppen, type Menuegruppe } from "@/components/menue";
import { Mitschrift } from "@/components/Mitschrift";
import { NutzungHinweis } from "@/components/Nutzung";
import { SuchDialog } from "@/components/PersonenSuche";
import { Speicherampel, Speicherzeichen } from "@/components/Speicherampel";
import { VerbesserungVorschlagen } from "@/components/Verbesserung";
import { Handyweg, Seitenweg, Wegleiste } from "@/components/Wegleiste";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { titelVon } from "@/model/titel";
import { useStand } from "@/stand/kontext";
import { geheWeiter, personAus, stelleImVerlauf, WegKontext, type Weg } from "@/stand/weg";

/** Gemeinsamer Rahmen: am PC Seitenleiste links, am Handy Suche oben und Leiste unten. */
export function Rahmen({ children }: { children: ReactNode }) {
  const [sucheOffen, setzeSucheOffen] = useState(false);
  const navigiere = useNavigate();
  const { pathname, search } = useLocation();
  // Der große Baum liegt am Handy über allem und zeigt beides selbst (`Baumkopf`).
  const imVollbild = pathname === "/baum/alle" || (pathname.startsWith("/baum") && new URLSearchParams(search).has("gross"));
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
      <div className="min-h-dvh lg:grid print:block lg:grid-cols-[min(17rem,22vw)_minmax(0,1fr)] gross:lg:grid-cols-[min(17rem,27vw)_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh flex-col gap-2 border-r bg-leiste p-3 lg:flex flach:gap-1.5 flach:py-2 print:hidden">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <Logo />
            <p className="min-w-0 font-serif text-xl leading-tight font-semibold wrap-break-word">{titelVon(baum)}</p>
          </div>
          {drive?.geteiltVon && <p className="-mt-2 px-2 leading-snug text-muted-foreground">Gemeinsam mit {drive.geteiltVon}</p>}
          <Speicherampel knapp className="shrink-0" />
          <Seitenweg />
          {/* Die Startseite hat selbst ein Suchfeld. Die Taste Strg+K geht überall, wird aber nirgends genannt. */}
          {(gast || pathname !== "/") && (
            <Button
              variant="outline"
              className="justify-start border-input bg-card px-3 font-normal maus:h-9"
              onClick={() => setzeSucheOffen(true)}
            >
              <Search aria-hidden="true" />
              Person suchen
            </Button>
          )}
          <Seitenmenue />
          <Zugang className="shrink-0 px-2" />
          {/* Gäste haben keine „Einstellungen“, wo der Link sonst steht. */}
          {gast && <DatenschutzLink className="shrink-0 px-2" />}
        </aside>

        <div className="flex min-w-0 flex-col pb-(--reiter) max-lg:min-h-dvh lg:pb-0 print:min-h-0 print:pb-0">
          {/* Eine Zeile, damit für den Inhalt mehr bleibt. Mit Rückweg ist von der Suche nur die Lupe da, wie über dem Baum. */}
          <header className="sticky top-0 z-20 flex h-(--kopfzeile) items-center gap-2 border-b bg-leiste px-3 lg:hidden print:hidden">
            <Handyweg
              suche={(mitRueckweg) => (
                <Button
                  variant="outline"
                  size={mitRueckweg ? "icon" : "default"}
                  aria-label="Person suchen"
                  className={cn("border-input bg-card", !mitRueckweg && "min-w-0 flex-1 justify-start font-normal text-muted-foreground")}
                  onClick={() => setzeSucheOffen(true)}
                >
                  <Search aria-hidden="true" />
                  {!mitRueckweg && "Person suchen"}
                </Button>
              )}
            />
            <Speicherzeichen />
          </header>
          <div className="sticky top-0 z-20 bg-background max-lg:hidden print:hidden"><Wegleiste /></div>
          <NeueFassung />
          <NutzungHinweis />
          {/* Auf diesen beiden Seiten steht die ganze Anzeige ohnehin. */}
          {!imVollbild && !["/mehr", "/einstellungen"].includes(pathname) && <Speicherampel nurRot className="m-3 mb-0 lg:hidden print:hidden" />}
          {!imVollbild && <LetzteAenderung className="border-b bg-accent py-1 pr-1 pl-4 lg:hidden print:hidden" />}
          <main className="flex flex-1 flex-col">{children}</main>
        </div>

        <nav
          aria-label="Hauptmenü"
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t bg-leiste pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
        >
          <Reiter ziel="/" aktivBei={START} symbol={<House />}>Start</Reiter>
          <Reiter ziel="/baum" aktivBei={BAUM} symbol={<Network />}>Baum</Reiter>
          <Reiter ziel="/personen" aktivBei={PERSONEN} symbol={<UsersRound />}>Personen</Reiter>
          {/* Alles andere öffnet man am Handy über „Mehr“. */}
          <Reiter ziel="/mehr" aktivBei={gehoertZu(pathname, [...START, ...BAUM, ...PERSONEN]) ? [] : [pathname]} symbol={<Menu />}>Mehr</Reiter>
        </nav>

        <WurdeAktualisiert />
        <SuchDialog
          titel="Person suchen"
          neu
          hinweis="Vorname, Nachname, Rufname oder Geburtsname. Kleine Tippfehler machen nichts."
          offen={sucheOffen}
          onOffen={setzeSucheOffen}
          ohne={[personAus(pathname) ?? ""]}
          onWahl={(p) => void navigiere(`/person/${p.id}`)}
        />
        {/* Neue Seiten beginnen oben, beim Zurückgehen steht man wieder an derselben Stelle. */}
        <ScrollRestoration getKey={stelleImVerlauf} />
      </div>
    </WegKontext>
  );
}

const EINSTELLUNGEN = ["/einstellungen", "/anzeige", "/verlauf", "/einlesen", "/zurueckspielen", "/auswertung"];

/** Am PC: Die wichtigsten Punkte stehen oben fest, die Einstellungen unten, dazwischen die Gruppen. */
function Seitenmenue() {
  const id = useId();
  const { pathname } = useLocation();
  const { gast } = useStand();
  const gruppen = useMenuegruppen();
  const { menue, oben, unten, eng, luftig, dicht, mitInhalt } = useEng(gruppen);

  // Ist es eng, steht immer nur eine Gruppe offen: die der geöffneten Seite, sonst die zuletzt benutzte.
  const hier = gruppen.find((g) => g.punkte.some((p) => gehoertZu(pathname, p.aktivBei ?? [p.ziel])))?.titel;
  const [offen, setzeOffen] = useState(hier ?? gruppen[0]?.titel);
  const [zuletztHier, setzeZuletztHier] = useState(hier);
  if (hier !== zuletztHier) {
    setzeZuletztHier(hier);
    if (hier) setzeOffen(hier);
  }

  return (
    // Als Maß für `niedrig`: Bleibt zu wenig Höhe, rollt das ganze Menü statt nur der Mitte.
    <nav ref={menue} aria-label="Hauptmenü" className="@container-[size] -mx-1 min-h-0 flex-1">
      <div className="flex h-full flex-col niedrig:overflow-y-auto">
        <div ref={oben} className="shrink-0 px-1">
          {/* Der kräftigste Kasten im Menü, ohne Titel: Das hier braucht man am häufigsten. */}
          <div className="rounded-lg border-2 border-primary bg-accent/60">
            <Menuepunkt wichtig ziel="/" aktivBei={START} symbol={<House />}>Startseite</Menuepunkt>
            <Menuepunkt wichtig ziel="/baum" aktivBei={BAUM} symbol={<Network />}>Stammbaum</Menuepunkt>
            <Menuepunkt wichtig ziel="/personen" aktivBei={PERSONEN} symbol={<UsersRound />}>Alle Personen</Menuepunkt>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-1 niedrig:flex-none niedrig:overflow-visible">
          {gruppen.map(({ titel, neu, inhalt, punkte }, i) => {
            const auf = !eng || offen === titel;
            const zeilen = punkte.map((p) => <Menuepunkt key={p.ziel} dicht={dicht} ziel={p.ziel} aktivBei={p.aktivBei} symbol={p.symbol}>{p.name}</Menuepunkt>);
            // Ein Kasten um Balken und Punkte: So sieht man, was zusammengehört, und zugeklappt, was sich aufklappen lässt.
            const kasten = cn("border border-input bg-card", luftig ? "mt-1.5 rounded-lg" : "-mt-px first:mt-1.5 first:rounded-t-lg last:rounded-b-lg");
            if (!eng) {
              return (
                <div key={titel} role="group" aria-labelledby={`${id}-${i}`} className={kasten}>
                  <p id={`${id}-${i}`} className="flex h-6 items-center rounded-t-[inherit] border-b border-input bg-accent px-3 leading-tight font-semibold text-accent-foreground">{titel}</p>
                  <div className="xl:pl-2">{zeilen}</div>
                </div>
              );
            }
            return (
              <div key={titel} role="group" aria-labelledby={`${id}-${i}`} className={kasten}>
                <button
                  type="button"
                  aria-expanded={auf}
                  onClick={() => setzeOffen(auf ? undefined : titel)}
                  className={cn(
                    ZEILE, "w-full justify-between rounded-[inherit] bg-accent pr-2 text-left text-accent-foreground hover:bg-primary/25 focus-visible:ring-inset",
                    auf && "rounded-b-none border-b border-input",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className={cn("block leading-tight font-semibold", mitInhalt && !auf && "mt-1")}>
                      <span id={`${id}-${i}`}>{titel}</span>
                      {neu && !auf && ` · ${neu}`}
                    </span>
                    {mitInhalt && !auf && <span aria-hidden="true" className="-mt-0.5 mb-1 block h-5 truncate leading-5">{inhalt}</span>}
                  </span>
                  <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full border border-primary bg-card text-primary">
                    <ChevronDown strokeWidth={2.5} className={cn(auf && "rotate-180")} />
                  </span>
                </button>
                {auf && <div className="xl:pl-2">{zeilen}</div>}
              </div>
            );
          })}
        </div>
        <div ref={unten} className="shrink-0 border-t px-1 py-1">
          {gast ? (
            <>
              <Menuepunkt ziel="/anzeige" symbol={<ALargeSmall />}>Anzeige</Menuepunkt>
              <Aktualisieren variant="ghost" className="h-auto min-h-11 w-full justify-start gap-3 rounded-lg px-3 text-base has-[>svg]:px-3 maus:min-h-8 [&_svg]:size-5" />
            </>
          ) : (
            <div className="flex items-stretch gap-1 *:first:flex-1">
              <Menuepunkt ziel="/einstellungen" aktivBei={EINSTELLUNGEN} symbol={<Settings />}>Einstellungen</Menuepunkt>
              <VerbesserungVorschlagen nurZeichen className="h-auto border-input bg-card px-3 has-[>svg]:px-3" />
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

/**
 * Hat das Menü mit allen Gruppen offen nicht Platz? Und wenn nicht, wenigstens mit einer Zeile Inhalt je zugeklappter
 * Gruppe, egal welche offen ist? Gerechnet statt am Überstand gemessen: Der verschwindet, sobald
 * zugeklappt ist, und das Menü spränge hin und her.
 */
function useEng(gruppen: Menuegruppe[]) {
  const menue = useRef<HTMLElement>(null);
  const oben = useRef<HTMLDivElement>(null);
  const unten = useRef<HTMLDivElement>(null);
  const [eng, setzeEng] = useState(false);
  const [luftig, setzeLuftig] = useState(true);
  const [dicht, setzeDicht] = useState(false);
  const [mitInhalt, setzeMitInhalt] = useState(false);
  const zeilen = gruppen.reduce((summe, g) => summe + g.punkte.length, 0);
  const titel = gruppen.length;
  const groesste = Math.max(...gruppen.map((g) => g.punkte.length));
  useLayoutEffect(() => {
    const miss = () => {
      const zeile = oben.current!.querySelector("a")!.getBoundingClientRect().height;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const fest = oben.current!.offsetHeight + unten.current!.offsetHeight;
      // Aneinandergerückt, mit einem Abstand darüber und gemeinsamen Rahmen; ein Bildpunkt Reserve fürs Runden.
      const offen = fest + zeilen * zeile + titel * (GRUPPENTITEL * rem + 1) + ABSTAND * rem + 2;
      // Reicht das nicht, rücken mit der Maus die Zeilen in den Kästen zusammen, bevor etwas zuklappt.
      const mitMaus = document.documentElement.hasAttribute("data-maus");
      const offenDicht = mitMaus ? offen - zeilen * (zeile - DICHT * rem) : offen;
      const offenLuftig = offen + (titel - 1) * (ABSTAND * rem + 1);
      const mitZeile = fest + titel * (zeile + ABSTAND * rem + 3) + groesste * zeile + (titel - 1) * INHALT * rem;
      // Unter `lg` ist die Leiste ausgeblendet und hat keine Höhe.
      const da = menue.current!.clientHeight;
      if (da === 0) return;
      setzeEng(offenDicht > da);
      setzeDicht(offen > da && offenDicht <= da);
      setzeLuftig(offenLuftig <= da || (offenDicht > da && mitZeile <= da));
      setzeMitInhalt(mitZeile <= da);
    };
    miss();
    const waechter = new ResizeObserver(miss);
    // Oben ändert sich die Höhe mit der Schriftgröße, unten mit der Glühbirne.
    for (const teil of [menue, oben, unten]) waechter.observe(teil.current!);
    return () => waechter.disconnect();
  }, [zeilen, titel, groesste]);
  return { menue, oben, unten, eng, luftig, dicht, mitInhalt };
}

/** Höhe eines Gruppentitels in rem, gleich `h-6`. */
const GRUPPENTITEL = 1.5;
/** Abstand über einem Kasten in rem, gleich `mt-1.5`; seine Rahmen kommen in px dazu. */
const ABSTAND = 0.375;
/** Zeilenhöhe in rem, wenn es knapp wird, gleich `h-[1.7rem]`. */
const DICHT = 1.7;
/** Um so viel rem wird ein Balken mit Inhalt höchstens höher als eine Zeile. */
const INHALT = 1;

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
  return gehoertZu(pathname, aktivBei);
}

// Mit der Maus genügen 32 px; nur mit dem Finger bedient bleiben es 44 px.
const ZEILE =
  "flex min-h-11 items-center gap-2 rounded-lg px-3 xl:gap-3 maus:min-h-[max(32px,1.9rem)] outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring [&_svg]:size-5 [&_svg]:shrink-0";

function Menuepunkt({ ziel, aktivBei, symbol, wichtig, dicht, children }: PunktProps & { wichtig?: boolean; dicht?: boolean }) {
  const aktiv = useAktiv(ziel, aktivBei);
  return (
    <Link
      to={ziel}
      aria-current={aktiv ? "page" : undefined}
      className={cn(
        ZEILE,
        // Größere Schrift, aber gleich hohe Zeilen: `useEng` rechnet mit einer Höhe für alle.
        "gross:wrap-anywhere",
        wichtig ? "rounded-md text-lg leading-tight font-semibold hover:bg-primary/20" : "font-medium",
        dicht && "maus:h-[1.7rem] maus:min-h-0",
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
        "flex min-h-16 kompakt:min-h-14 flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-base gross:text-[length:min(1rem,5vw)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset [&_svg]:size-6",
        aktiv ? "border-primary font-semibold text-primary" : "text-muted-foreground",
      )}
    >
      {symbol}
      {children}
    </Link>
  );
}

/** Wo man ist, wenn nichts gespeichert wird: Beispiel oder Familien-Link. */
export function Zugang({ className }: { className?: string }) {
  const { beispiel, gast, wechsle } = useStand();
  if (!beispiel && !gast) return null;
  return (
    <div className={className}>
      <p className="leading-snug text-muted-foreground">
        {gast ? gast.mitbau ? "Du baust über einen Mitbau-Link mit. Übernommen wird, was in der Familie durchgesehen ist." : "Du liest über einen Familien-Link. Ändern kann nur, wer den Stammbaum führt." : "Beispiel mit erfundenen Daten. Änderungen werden nicht gespeichert."}
      </p>
      <Button variant="outline" className="mt-2 w-full border-input bg-card" onClick={wechsle}>{gast ? "Verlassen" : "Beispiel beenden"}</Button>
    </div>
  );
}
