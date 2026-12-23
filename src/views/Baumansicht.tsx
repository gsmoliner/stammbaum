import { select, zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior } from "d3";
import { LocateFixed, Minus, Network, Pencil, Plus, RotateCcw, UserRound, X } from "lucide-react";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { Angehoerige } from "@/components/Angehoerige";
import { Bildnis } from "@/components/Bildnis";
import { NichtGefunden } from "@/components/NichtGefunden";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { cn } from "@/lib/utils";
import { alterText, lebensjahre, lebenszeile, kurzName, vollerName } from "@/model/abfragen";
import { berechneBaum, KASTEN, type Baumbild, type Kasten } from "@/model/baumlayout";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

// Darunter wird die Schrift in den Kästchen zu klein; dann lieber nur einen Ausschnitt zeigen.
const KLEINSTE_STARTGROESSE = 0.8;

export function Baumansicht() {
  const { id } = useParams();
  const { baum } = useStand();
  if (!Object.keys(baum.personen).length) return <Navigate to="/" replace />;
  const mitteId = id ?? baum.meta.stammpersonId ?? Object.keys(baum.personen)[0] ?? "";
  // key: Mit einer neuen Mitte beginnt die Ansicht frisch, samt Ausschnitt und Auswahl.
  return baum.personen[mitteId] ? <Baum key={mitteId} mitteId={mitteId} /> : <NichtGefunden />;
}

function Baum({ mitteId }: { mitteId: string }) {
  const { baum } = useStand();
  const mitte = baum.personen[mitteId]!;
  const [mitPartnern, setzeMitPartnern] = useState(true);
  const [gewaehltId, setzeGewaehltId] = useState<string | undefined>(() =>
    window.matchMedia("(min-width: 1024px)").matches ? mitteId : undefined,
  );
  const [neu, setzeNeu] = useState<{ person: Person; art: "vater" | "mutter" }>();
  const bild = useMemo(() => berechneBaum(baum, mitteId, { mitPartnern }), [baum, mitteId, mitPartnern]);
  const { flaeche, ebene, passeEin, vergroessere, zeige } = useAusschnitt(bild);
  const gewaehlt = gewaehltId ? baum.personen[gewaehltId] : undefined;

  return (
    <div className="flex flex-1 flex-col lg:h-dvh lg:flex-none lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 lg:p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <h1 className="text-xl font-semibold sm:text-3xl">Stammbaum von {kurzName(mitte)}</h1>
          <div className="flex min-h-11 items-center gap-2 lg:ml-auto">
            <Switch id="partner" checked={mitPartnern} onCheckedChange={setzeMitPartnern} />
            <Label htmlFor="partner" className="flex min-h-11 items-center text-base">Partner zeigen</Label>
          </div>
        </div>

        <div
          ref={flaeche}
          role="group"
          aria-label="Stammbaum, mit der Maus oder dem Finger verschiebbar"
          className="relative h-[calc(100dvh-14.5rem)] cursor-grab touch-none overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche active:cursor-grabbing lg:h-auto lg:min-h-0 lg:flex-1"
          // Der Browser würde beim Weiterspringen mit der Tabulatortaste sonst selbst verschieben.
          onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
        >
          <div ref={ebene} className="absolute top-0 left-0 origin-top-left">
            <Linien bild={bild} />
            {bild.kaesten.map((k) => (
              <Kaestchen
                key={k.schluessel}
                kasten={k}
                person={baum.personen[k.personId]!}
                istMitte={!k.fehlt && k.personId === mitteId}
                gewaehlt={!k.fehlt && k.personId === gewaehltId}
                onKlick={() =>
                  k.fehlt
                    ? setzeNeu({ person: baum.personen[k.personId]!, art: k.fehlt })
                    : setzeGewaehltId(k.personId)
                }
                onFokus={() => zeige(k)}
              />
            ))}
          </div>
          <div className="absolute bottom-3 left-3 flex cursor-default overflow-hidden rounded-xl border border-input bg-card shadow-sm">
            <Button variant="ghost" size="icon" className="rounded-none" aria-label="Verkleinern" onClick={() => vergroessere(1 / 1.25)}><Minus /></Button>
            <Button variant="ghost" size="icon" className="rounded-none" aria-label="Vergrößern" onClick={() => vergroessere(1.25)}><Plus /></Button>
            <Button variant="ghost" className="rounded-none border-l border-border px-4" onClick={passeEin}>
              <RotateCcw aria-hidden="true" />
              Ansicht zurücksetzen
            </Button>
          </div>
        </div>
      </div>

      {gewaehlt && <Details person={gewaehlt} istMitte={gewaehlt.id === mitteId} onZu={() => setzeGewaehltId(undefined)} />}
      {neu && <PersonHinzufuegen bezug={neu} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}

function Linien({ bild: { rahmen, linien } }: { bild: Baumbild }) {
  return (
    <svg
      aria-hidden="true"
      className="absolute fill-none stroke-baumlinie"
      style={{ left: rahmen.x, top: rahmen.y }}
      width={rahmen.breite}
      height={rahmen.hoehe}
      viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
    >
      {linien.map((l) => (
        <path
          key={l.schluessel}
          d={l.pfad}
          strokeWidth={l.art === "paar" ? 4 : 2}
          strokeDasharray={l.art === "getrennt" ? "3 5" : l.art === "offen" ? "6 6" : undefined}
        />
      ))}
    </svg>
  );
}

interface KaestchenProps {
  kasten: Kasten;
  person: Person;
  istMitte: boolean;
  gewaehlt: boolean;
  onKlick: () => void;
  onFokus: () => void;
}

function Kaestchen({ kasten, person, istMitte, gewaehlt, onKlick, onFokus }: KaestchenProps) {
  const lage = {
    left: kasten.x - KASTEN.breite / 2,
    top: kasten.y - KASTEN.hoehe / 2,
    width: KASTEN.breite,
    height: KASTEN.hoehe,
  };
  const beiTastatur = (e: React.FocusEvent) => e.currentTarget.matches(":focus-visible") && onFokus();
  if (kasten.fehlt) {
    const wer = kasten.fehlt === "vater" ? "Vater" : "Mutter";
    return (
      <button
        type="button"
        style={lage}
        onClick={onKlick}
        onFocus={beiTastatur}
        aria-label={`${wer} hinzufügen für ${vollerName(person)}`}
        className="absolute flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-baumlinie bg-baumflaeche leading-tight outline-none hover:bg-card focus-visible:ring-4 focus-visible:ring-ring"
      >
        <Plus aria-hidden="true" className="size-5" />
        {wer} hinzufügen
      </button>
    );
  }
  return (
    <button
      type="button"
      style={lage}
      onClick={onKlick}
      onFocus={beiTastatur}
      aria-pressed={gewaehlt}
      className={cn(
        "absolute flex cursor-pointer flex-col items-center justify-center border-2 px-3 text-center leading-tight shadow-sm outline-none hover:shadow-md focus-visible:ring-4 focus-visible:ring-ring",
        geschlechtsfarbe(person.geschlecht),
        person.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-md",
        istMitte && "border-4 border-primary",
        gewaehlt && "ring-4 ring-primary/45",
      )}
    >
      <span className="line-clamp-2 font-serif text-lg leading-[1.15] font-semibold">{kurzName(person)}</span>
      <span className="mt-0.5">{lebensjahre(person)}</span>
      {kasten.mehr && (
        <span className="absolute -right-2 -bottom-2 flex size-6 items-center justify-center rounded-full border border-baumlinie bg-card">
          <Network aria-hidden="true" className="size-3.5" />
          <span className="sr-only">Weitere Angehörige nicht im Bild</span>
        </span>
      )}
    </button>
  );
}

function Details({ person, istMitte, onZu }: { person: Person; istMitte: boolean; onZu: () => void }) {
  const navigiere = useNavigate();
  return (
    <aside
      aria-label={`Details zu ${vollerName(person)}`}
      className="overflow-y-auto border-t bg-card p-5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-lg:z-10 max-lg:max-h-[48dvh] max-lg:rounded-t-2xl max-lg:shadow-[0_-6px_24px_rgb(0_0_0/0.15)] lg:w-88 lg:shrink-0 lg:border-t-0 lg:border-l"
    >
      <div className="flex items-start gap-3">
        <Bildnis person={person} groesse="mittel" />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl leading-tight font-semibold wrap-break-word">{vollerName(person)}</h2>
          {person.weitereNamen && <p className="font-serif text-muted-foreground italic">{person.weitereNamen.join(" · ")}</p>}
        </div>
        <Button variant="ghost" size="icon" className="-mt-2 -mr-2" aria-label="Details schließen" onClick={onZu}><X /></Button>
      </div>
      <div className="mt-3 leading-relaxed">
        <p>{lebenszeile(person, "geburt")}</p>
        <p>{lebenszeile(person, "tod")}</p>
        <p className="text-muted-foreground">{alterText(person)}</p>
      </div>
      <div className="my-4 grid gap-2">
        <div className="flex flex-wrap gap-2 *:flex-1">
          <Button asChild><Link to={`/person/${person.id}`}><UserRound aria-hidden="true" />Ganze Karte</Link></Button>
          <Button asChild variant="outline" className="border-input bg-card max-lg:hidden">
            <Link to={`/person/${person.id}/bearbeiten`}><Pencil aria-hidden="true" />Bearbeiten</Link>
          </Button>
        </div>
        {!istMitte && (
          <Button variant="outline" className="border-input bg-card" onClick={() => void navigiere(`/baum/${person.id}`)}>
            <LocateFixed aria-hidden="true" />
            In die Mitte stellen
          </Button>
        )}
      </div>
      {person.notiz && <p className="mb-5 line-clamp-5 font-serif max-lg:hidden leading-relaxed">{person.notiz}</p>}
      <Angehoerige person={person} kompakt />
    </aside>
  );
}

/** Verschieben und Zoomen; `passeEin` zeigt alles oder, wenn das zu klein würde, die Umgebung der mittleren Person. */
function useAusschnitt({ rahmen, mitte }: Baumbild) {
  const flaeche = useRef<HTMLDivElement>(null);
  const ebene = useRef<HTMLDivElement>(null);
  const verhalten = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null);
  const bewegt = useRef(false);
  const { x, y, breite, hoehe } = rahmen;
  const { x: mitteX, y: mitteY } = mitte;

  useLayoutEffect(() => {
    // Direkt am Element statt über React-Zustand: Beim Ziehen müssen sonst alle Kästchen neu gezeichnet werden.
    verhalten.current = zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.25, 2])
      .on("zoom", ({ transform: t, sourceEvent }: D3ZoomEvent<HTMLDivElement, unknown>) => {
        if (sourceEvent) bewegt.current = true;
        ebene.current!.style.transform = `translate(${t.x}px, ${t.y}px) scale(${t.k})`;
      });
    const auswahl = select(flaeche.current!).call(verhalten.current).on("dblclick.zoom", null);
    return () => void auswahl.on(".zoom", null);
  }, []);

  const passeEin = useCallback(() => {
    const el = flaeche.current!;
    const rand = 32;
    // Unten Platz für die Bedienleiste lassen.
    const unten = 72;
    const frei = { b: el.clientWidth - 2 * rand, h: el.clientHeight - rand - unten };
    const passend = Math.min(frei.b / breite, frei.h / hoehe, 1);
    const k = Math.max(passend, KLEINSTE_STARTGROESSE);
    // Was nicht ganz Platz hat, wird auf die mittlere Person ausgerichtet.
    const mx = breite * k <= frei.b ? x + breite / 2 : begrenze(mitteX, x + frei.b / 2 / k, x + breite - frei.b / 2 / k);
    const my = hoehe * k <= frei.h ? y + hoehe / 2 : begrenze(mitteY, y + frei.h / 2 / k, y + hoehe - frei.h / 2 / k);
    select(el).call(
      verhalten.current!.transform,
      zoomIdentity.translate(rand + frei.b / 2 - mx * k, rand + frei.h / 2 - my * k).scale(k),
    );
    bewegt.current = false;
  }, [x, y, breite, hoehe, mitteX, mitteY]);

  useLayoutEffect(passeEin, [passeEin]);
  // Layout-Effekt, damit der Beobachter beim Wechsel der Mitte endet, bevor die Fläche verschwindet.
  useLayoutEffect(() => {
    const beobachter = new ResizeObserver(() => {
      // Öffnen der Details ändert die Breite; einen selbst gewählten Ausschnitt dabei nicht verwerfen.
      if (!bewegt.current) passeEin();
    });
    beobachter.observe(flaeche.current!);
    return () => beobachter.disconnect();
  }, [passeEin]);

  const vergroessere = (faktor: number) => {
    bewegt.current = true;
    select(flaeche.current!).call(verhalten.current!.scaleBy, faktor);
  };
  const zeige = (k: { x: number; y: number }) => {
    bewegt.current = true;
    select(flaeche.current!).call(verhalten.current!.translateTo, k.x, k.y);
  };
  return { flaeche, ebene, passeEin, vergroessere, zeige };
}

function begrenze(wert: number, von: number, bis: number): number {
  return Math.min(Math.max(wert, von), bis);
}
