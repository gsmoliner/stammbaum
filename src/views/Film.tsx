import { Maximize, Pause, Play, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { istSchmal, macheMaler, waehleSchilder, type Schild } from "@/lib/filmbild";
import { cn } from "@/lib/utils";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { berechneFilm, kamerafahrt, type Film as Filmdaten } from "@/model/film";
import { hauptfoto } from "@/model/fotos";
import { titelVon } from "@/model/titel";
import type { Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";

/** So lange ohne Bewegung, dann verschwinden die Knöpfe. */
const RUHE = 3000;
const SPRUNG = 5;

/** Der Stammbaum wächst Jahr für Jahr, am Ende steht eine Person mit all ihren Vorfahren. Gedacht für den Fernseher. */
export function Film() {
  const { baum } = useStand();
  const { id } = useParams();
  const heldId = id && id in baum.personen ? id : startpersonId(baum);
  if (!heldId) return <Navigate to="/" replace />;
  return <Vorfuehrung key={heldId} baum={baum} heldId={heldId} />;
}

function Vorfuehrung({ baum, heldId }: { baum: Stammbaum; heldId: string }) {
  const navigiere = useNavigate();
  const film = useMemo(() => berechneFilm(baum, heldId), [baum, heldId]);
  const [begonnen, setzeBegonnen] = useState(false);
  const [laeuft, setzeLaeuft] = useState(false);
  const [abschnitt, setzeAbschnitt] = useState<Abschnitt>("jahre");
  const flaeche = useRef<HTMLDivElement>(null);
  const jahr = useRef<HTMLParagraphElement>(null);
  const zahl = useRef<HTMLParagraphElement>(null);
  const regler = useRef<HTMLInputElement>(null);

  // Jahr, Zahl und Regler ändern sich mit jedem Bild; über React liefe das auf älteren Geräten nicht flüssig.
  const zeige = useCallback(
    (t: number) => {
      const j = String(film.jahrBei(t));
      jahr.current!.textContent = j;
      const da = film.punkte.findLastIndex((p) => p.zeit <= t) + 1;
      zahl.current!.textContent = da === 1 ? "1 Mensch" : `${da} Menschen`;
      regler.current!.value = String(t);
      regler.current!.setAttribute("aria-valuetext", j);
      setzeAbschnitt(abschnittBei(film, t));
      if (t >= film.dauer) setzeLaeuft(false);
    },
    [film],
  );
  const { leinwand, springe, zeit } = useLeinwand(baum, film, laeuft, zeige);

  const spiele = useCallback(() => {
    // Der Schieber rundet und erreicht das genaue Ende nicht immer.
    if (abschnittBei(film, zeit()) === "ende") springe(0);
    setzeBegonnen(true);
    setzeLaeuft(true);
  }, [film, springe, zeit]);
  const beginne = () => {
    // Am iPhone gibt es das nicht; dort füllt die Ansicht das Fenster.
    document.documentElement.requestFullscreen?.().catch(() => {});
    spiele();
    flaeche.current?.focus();
  };
  const beende = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    if (window.history.state?.idx > 0) void navigiere(-1);
    else void navigiere("/");
  }, [navigiere]);

  useEffect(() => flaeche.current?.focus(), []);
  useWachbleiben(laeuft);
  const bedienbar = useBedienbar(laeuft);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (document.querySelector("[role=dialog]")) return;
      const aufRegler = e.target === regler.current;
      if (e.key === "Escape") return beende();
      if (!begonnen) return;
      if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        if (laeuft) setzeLaeuft(false);
        else spiele();
      } else if (e.key === "ArrowRight" && !aufRegler) springe(zeit() + SPRUNG);
      else if (e.key === "ArrowLeft" && !aufRegler) springe(zeit() - SPRUNG);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [begonnen, laeuft, beende, spiele, springe, zeit]);

  const { held } = film;
  const menschen = film.punkte.length;
  const amEnde = abschnitt === "ende";
  return (
    // Eigenes Farbprofil: Im Dunkeln leuchten die Lichter, egal was sonst eingestellt ist.
    <div ref={flaeche} tabIndex={-1} data-farben="nacht" className={cn("fixed inset-0 z-40 overflow-hidden bg-background text-foreground outline-none", !bedienbar && "cursor-none")}>
      <canvas ref={leinwand} role="img" aria-label={`Der Stammbaum wächst von ${film.jahre[0]} bis heute`} className="absolute inset-0 size-full" />

      {!begonnen && (
        <div className="absolute inset-0 flex overflow-y-auto bg-background/75 p-5">
          <div className="m-auto max-w-2xl text-center">
            <p className="font-serif text-xl text-muted-foreground">{titelVon(baum)}</p>
            <h1 className="mt-1 text-5xl font-semibold text-primary md:text-7xl">Familienfilm</h1>
            <p className="mt-4 text-lg md:text-xl">
              {menschen === 1 ? "Ein Mensch" : `${menschen} Menschen`}, {film.jahre[0]} bis heute, in {dauerText(film.dauer)}. Der Stammbaum wächst Jahr für Jahr, und am Ende steht {kurzName(held.person)}.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" onClick={beginne}><Play aria-hidden="true" />Abspielen</Button>
              <Personenwahl ohne={[held.person.id]} onWahl={(p) => void navigiere(`/film/${p.id}`, { replace: true })} />
              <Button variant="outline" className="border-input bg-card" onClick={beende}><X aria-hidden="true" />Beenden</Button>
            </div>
            <p className="mt-7 text-muted-foreground">
              Wer stirbt, leuchtet schwächer weiter.
              {film.punkte.some((p) => p.ungefaehr) && " Ein Ring heißt: Das Geburtsjahr ist nicht eingetragen, die Person steht nur ungefähr bei ihrer Generation."}
            </p>
          </div>
        </div>
      )}

      {begonnen && <h1 className="sr-only">Familienfilm</h1>}
      <div className={cn("pointer-events-none absolute left-5 max-md:top-[calc(1.25rem+env(safe-area-inset-top))] md:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] transition-opacity duration-700 md:left-10", (!begonnen || abschnitt !== "jahre") && "opacity-0")}>
        <p ref={jahr} className="font-serif text-6xl leading-none font-semibold tabular-nums text-primary md:text-8xl" />
        <p ref={zahl} className="mt-1 text-lg tabular-nums md:text-2xl" />
      </div>

      {begonnen && (abschnitt === "portraet" || amEnde) && (
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-20 flex animate-in justify-center p-5 duration-1000 fade-in-0 motion-reduce:animate-none">
          <div className={cn("max-w-2xl rounded-3xl bg-background/85 px-7 py-5 text-center", amEnde ? "m-auto" : "mt-auto mb-4")}>
            {abschnitt === "portraet" ? (
              <>
                <div className="flex justify-center"><Bildnis person={held.person} groesse="gross" /></div>
                <h2 className="mt-3 text-4xl font-semibold text-primary md:text-6xl">{kurzName(held.person)}</h2>
                {held.person.lebt || held.ungefaehr ? null : <p className="mt-1 text-xl text-muted-foreground">{lebensjahre(held.person)}</p>}
                {film.vorfahren > 0 && (
                  <p className="mt-3 text-lg md:text-2xl">
                    {film.vorfahren === 1 ? "Ein bekannter Vorfahre" : `${film.vorfahren} bekannte Vorfahren`} in {film.generationen === 1 ? "einer Generation" : `${film.generationen} Generationen`}
                  </p>
                )}
              </>
            ) : (
              <>
                <h2 className="text-4xl font-semibold text-primary md:text-6xl">{titelVon(baum)}</h2>
                <p className="mt-3 text-lg md:text-2xl">{menschen === 1 ? "Ein Mensch" : `${menschen} Menschen`}, {film.jahre[0]} bis heute</p>
              </>
            )}
          </div>
        </div>
      )}

      <div
        className={cn(
          "absolute inset-x-0 bottom-0 flex items-center gap-2 bg-leiste/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-opacity duration-500 focus-within:opacity-100",
          !begonnen ? "invisible" : !bedienbar && "opacity-0",
        )}
      >
        <Button size="icon" className="shrink-0" aria-label={laeuft ? "Anhalten" : amEnde ? "Noch einmal" : "Abspielen"} onClick={() => (laeuft ? setzeLaeuft(false) : spiele())}>
          {laeuft ? <Pause /> : amEnde ? <RotateCcw /> : <Play />}
        </Button>
        <input
          ref={regler}
          type="range"
          aria-label="Stelle im Film"
          min={0}
          max={film.dauer}
          step={0.1}
          defaultValue={0}
          onChange={(e) => springe(Number(e.target.value))}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
        />
        {document.fullscreenEnabled && (
          <Button
            variant="outline"
            size="icon"
            className="shrink-0 border-input bg-card"
            aria-label="Ganzer Bildschirm"
            onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
          >
            <Maximize />
          </Button>
        )}
        <Button variant="outline" size="icon" className="shrink-0 border-input bg-card" aria-label="Beenden" onClick={beende}><X /></Button>
      </div>
    </div>
  );
}

type Abschnitt = "jahre" | "weg" | "portraet" | "ende";
const abschnittBei = (film: Filmdaten, t: number): Abschnitt =>
  t >= film.schluss + 2 ? "ende" : t >= film.schluss - 0.5 ? "weg" : t >= film.portraet ? "portraet" : t >= film.weg ? "weg" : "jahre";

const dauerText = (sekunden: number) => {
  const minuten = Math.round(sekunden / 30) / 2;
  return minuten <= 1 ? "rund einer Minute" : `rund ${String(minuten).replace(".5", "½").replace(/^1½$/, "eineinhalb").replace(/^2$/, "zwei")} Minuten`;
};

/** Zeichenfläche samt Uhr. `zeige` bekommt nach jedem Bild den Zeitpunkt. */
function useLeinwand(baum: Stammbaum, film: Filmdaten, laeuft: boolean, zeige: (t: number) => void) {
  const { fotos } = useStand();
  const leinwand = useRef<HTMLCanvasElement>(null);
  // Vor dem Abspielen steht hinter dem Titel schon der fertige Stammbaum.
  const t = useRef(film.dauer);
  const male = useRef(() => {});

  useEffect(() => {
    const flaeche = leinwand.current!;
    const ctx = flaeche.getContext("2d")!;
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const maler = macheMaler(ctx, film);
    const bilder = new Map<string, HTMLImageElement>();
    let mass = { breite: 0, hoehe: 0 };
    let kamera = kamerafahrt(film, 1);
    let schilder: Schild[] = [];
    let vorbei = false;

    const richte = () => {
      const { clientWidth: breite, clientHeight: hoehe } = flaeche;
      if (!breite || !hoehe) return;
      // Mehr Bildpunkte sähe man kaum, sie kosten aber viel Rechenzeit.
      const dichte = Math.min(window.devicePixelRatio || 1, 2);
      flaeche.width = Math.round(breite * dichte);
      flaeche.height = Math.round(hoehe * dichte);
      ctx.setTransform(dichte, 0, 0, dichte, 0, 0);
      mass = { breite, hoehe };
      // Am Handy näher heran, sonst wären die Lichter zu klein.
      kamera = ruhig ? () => ({ x: 0.5, y: 0.5, zoom: 1 }) : kamerafahrt(film, istSchmal(mass) ? 5 : 3);
      schilder = waehleSchilder(ctx, film, kamera, mass, bilder);
      male.current();
    };
    male.current = () => {
      if (!mass.breite) return;
      maler(t.current, mass, kamera(t.current), schilder, ruhig);
      zeige(t.current);
    };
    const waechter = new ResizeObserver(richte);
    waechter.observe(flaeche);

    const geladen = Object.values(baum.personen).flatMap((p) => {
      const adresse = fotos.adresse(hauptfoto(p));
      if (!adresse) return [];
      const bild = Object.assign(new Image(), { src: adresse });
      // Ein unlesbares Bild fehlt dann eben im Film.
      return [bild.decode().then(() => void bilder.set(p.id, bild), () => {})];
    });
    // Mit der eigenen Schrift und den Fotos messen; bis dahin gilt die erste Auswahl.
    void Promise.all([document.fonts.load('600 20px "Source Serif 4 Variable"'), document.fonts.load('20px "Source Serif 4 Variable"'), ...geladen]).then(() => !vorbei && richte());
    return () => {
      vorbei = true;
      waechter.disconnect();
    };
  }, [baum, film, fotos, zeige]);

  useEffect(() => {
    if (!laeuft) return;
    let zuletzt = performance.now();
    let bild = requestAnimationFrame(function weiter(jetzt) {
      // Nach einer Pause des Geräts nicht springen.
      t.current = Math.min(film.dauer, t.current + Math.min(Math.max(jetzt - zuletzt, 0), 100) / 1000);
      zuletzt = jetzt;
      male.current();
      if (t.current < film.dauer) bild = requestAnimationFrame(weiter);
    });
    return () => cancelAnimationFrame(bild);
  }, [laeuft, film]);

  const springe = useCallback(
    (zu: number) => {
      t.current = Math.min(film.dauer, Math.max(0, zu));
      male.current();
    },
    [film],
  );
  const zeit = useCallback(() => t.current, []);
  return { leinwand, springe, zeit };
}

/** Der Bildschirm soll während des Films nicht dunkel werden. */
function useWachbleiben(an: boolean) {
  useEffect(() => {
    if (!an || !navigator.wakeLock) return;
    let sperre: WakeLockSentinel | undefined;
    let vorbei = false;
    const hole = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(
        (s) => (vorbei ? void s.release() : void (sperre = s)),
        () => {},
      );
    };
    hole();
    // Das Gerät gibt die Sperre frei, sobald die App in den Hintergrund geht.
    document.addEventListener("visibilitychange", hole);
    return () => {
      vorbei = true;
      document.removeEventListener("visibilitychange", hole);
      void sperre?.release();
    };
  }, [an]);
}

/** Knöpfe sind da, solange der Film steht oder sich gerade etwas bewegt hat. */
function useBedienbar(laeuft: boolean): boolean {
  const [bewegt, setzeBewegt] = useState(true);
  useEffect(() => {
    let uhr = setTimeout(() => setzeBewegt(false), RUHE);
    const merke = () => {
      clearTimeout(uhr);
      setzeBewegt(true);
      uhr = setTimeout(() => setzeBewegt(false), RUHE);
    };
    const arten = ["pointermove", "pointerdown", "keydown"] as const;
    arten.forEach((a) => window.addEventListener(a, merke));
    return () => {
      clearTimeout(uhr);
      arten.forEach((a) => window.removeEventListener(a, merke));
    };
  }, [laeuft]);
  return bewegt || !laeuft;
}
