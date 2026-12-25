import type { ZoomTransform } from "d3";
import { ArrowLeft, Map, Printer, Settings2 } from "lucide-react";
import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { Anfangshinweis, Details, Ergaenzen, Kaestchen, KNOPFREIHE, Legende, Linien, Paare, Zoomknoepfe, Zoomleiste, Zweigknopf } from "@/components/Baumteile";
import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { Richtungswahl } from "@/components/Richtungswahl";
import { Button } from "@/components/ui/button";
import { useAusschnitt, type Ausschnitt } from "@/lib/ausschnitt";
import { hinweisErledigt } from "@/lib/hinweis";
import { useRichtung } from "@/lib/richtung";
import { useSchmal } from "@/lib/schmal";
import { schalteUeberblick, useUeberblick } from "@/lib/ueberblick";
import type { Baumbild } from "@/model/baumlayout";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import { cn } from "@/lib/utils";
import { istLiegend, RICHTUNGEN, type Richtung } from "@/model/richtung";
import { elternseiten, type Elternseite } from "@/model/seiten";
import type { Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { kurzName } from "@/model/abfragen";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel, useWeg, zurueckZiel } from "@/stand/weg";

/** Alle Personen auf einem Bild. Oben ein Überblick, darunter der lesbare Ausschnitt. */
export function Gesamtansicht() {
  const { baum } = useStand();
  const [suche] = useSearchParams();
  const richtung = useRichtung();
  if (!Object.keys(baum.personen).length) return <Navigate to="/" replace />;
  const gesucht = suche.get("person") ?? "";
  return <Gesamt key={richtung} richtung={richtung} baum={baum} mitteId={gesucht in baum.personen ? gesucht : startpersonId(baum)!} />;
}

function Gesamt({ baum, mitteId, richtung }: { baum: Stammbaum; mitteId: string; richtung: Richtung }) {
  const { gast } = useStand();
  const schmal = useSchmal();
  const liegend = istLiegend(richtung);
  const ueberblick = useUeberblick();
  const [gewaehltId, setzeGewaehltId] = useGemerkt<string | undefined>("gewaehlt", undefined);
  const [neu, setzeNeu] = useState<Bezug>();
  const gemerkt = useMerkzettel<ZoomTransform>(`ausschnitt ${richtung}`);
  const bild = useMemo(() => berechneGesamtbild(baum, mitteId, !!gast, richtung), [baum, mitteId, gast, richtung]);
  const seiten = useMemo(() => elternseiten(baum, mitteId), [baum, mitteId]);
  const sichtbar = useRef<SVGRectElement>(null);
  const { flaeche, ebene, passeEin, vergroessere, zeige, zeigeUeberDetails } = useAusschnitt(bild, {
    kleinster: 0.05,
    ...(schmal && { rand: 12, unten: KNOPFREIHE }),
    gemerkt,
    onAusschnitt: (a) => zeichneRahmen(sichtbar.current, a),
  });
  const gewaehlt = gewaehltId ? baum.personen[gewaehltId] : undefined;
  const gewaehlterKasten = bild.kaesten.find((k) => k.personId === gewaehltId);

  const einstellungen = (
    <>
      <Richtungswahl className="lg:ml-auto" />
      <Button asChild variant="outline" className="border-input bg-card">
        <Link to="/poster"><Printer aria-hidden="true" />Als Poster drucken</Link>
      </Button>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {seiten.size > 0 && <p>Von {kurzName(baum.personen[mitteId]!)} aus:</p>}
        <Legende seiten={seiten} bild={bild} baum={baum} uebrige />
      </div>
    </>
  );
  const zahl = `${bild.kaesten.length} Personen, die ältesten ${RICHTUNGEN.find((r) => r.wert === richtung)!.aelteste}`;
  return (
    // Am Handy über der ganzen Oberfläche wie der große Baum, sonst bliebe für das Bild nur ein Drittel.
    <div className={schmal ? "fixed inset-0 z-30 flex flex-col bg-background [--details-unten:0px]" : "flex h-[calc(100dvh-3.5rem-1px)]"}>
      <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !schmal && "gap-3 p-5")}>
        {schmal ? (
          <Kopfzeile baum={baum} mitteId={mitteId} ueberblick={ueberblick} onUeberblick={schalteUeberblick}>
            <p>{zahl}</p>
            {einstellungen}
          </Kopfzeile>
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-3xl font-semibold">Ganzer Stammbaum</h1>
            <p className="text-muted-foreground">{zahl}</p>
            {einstellungen}
          </div>
        )}
        <div className={cn("flex min-h-0 flex-1", !schmal && "gap-3", !liegend && "flex-col")}>
          {(ueberblick || !schmal) && <Ueberblick schmal={schmal} liegend={liegend} bild={bild} seiten={seiten} sichtbar={sichtbar} onZeige={zeige} />}
          <div
            ref={flaeche}
            role="group"
            aria-label="Ganzer Stammbaum, mit der Maus oder dem Finger verschiebbar"
            className={cn("relative min-h-0 min-w-0 flex-1 cursor-grab touch-none overflow-hidden bg-baumflaeche active:cursor-grabbing", !schmal && "rounded-xl border border-baumlinie/50")}
            // Der Browser würde beim Weiterspringen mit der Tabulatortaste sonst selbst verschieben.
            onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
          >
            <div ref={ebene} className="absolute top-0 left-0 origin-top-left">
              <Linien bild={bild} />
              {bild.kaesten.map((k) => (
                <Kaestchen
                  key={k.schluessel}
                  klein
                  ohneWohnort={schmal}
                  kasten={k}
                  person={baum.personen[k.personId]!}
                  seite={seiten.get(k.personId)}
                  istMitte={k.personId === mitteId}
                  gewaehlt={k.personId === gewaehltId}
                  onKlick={() => {
                    setzeGewaehltId(k.personId);
                    hinweisErledigt();
                    if (schmal) zeigeUeberDetails(k, KLEINER_KASTEN.hoehe);
                  }}
                  onFokus={() => zeige(k)}
                />
              ))}
              <Paare bild={bild} onFokus={zeige} />
              {gewaehlt && gewaehlterKasten && <Zweigknopf kasten={gewaehlterKasten} person={gewaehlt} onFokus={zeige} />}
              {gewaehlt && <Ergaenzen bild={bild} person={gewaehlt} richtung={richtung} mass={KLEINER_KASTEN} onNeu={setzeNeu} />}
            </div>
            <Anfangshinweis schmal={schmal} />
            {schmal ? <Zoomknoepfe vergroessere={vergroessere} passeEin={passeEin} /> : <Zoomleiste vergroessere={vergroessere} passeEin={passeEin} />}
          </div>
        </div>
      </div>
      {gewaehlt && (
        <Details
          key={gewaehlt.id}
          person={gewaehlt}
          istMitte={false}
          onNeu={setzeNeu}
          oeffnen="Nur diesen Zweig zeigen"
          onZu={() => setzeGewaehltId(undefined)}
        />
      )}
      {neu && <PersonHinzufuegen bezug={neu} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}

interface KopfzeileProps {
  baum: Stammbaum;
  mitteId: string;
  ueberblick: boolean;
  onUeberblick: () => void;
  /** Klappt über dem Bild auf. */
  children: ReactNode;
}

/** Am Handy: zurück, Titel und zwei Knöpfe in einer Zeile. */
function Kopfzeile({ baum, mitteId, ueberblick, onUeberblick, children }: KopfzeileProps) {
  const navigiere = useNavigate();
  const zurueck = zurueckZiel(baum, useWeg());
  const [offen, setzeOffen] = useState(false);
  return (
    <div className="relative z-10 flex items-center border-b bg-leiste px-1 pt-[env(safe-area-inset-top)]">
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 text-primary"
        aria-label={zurueck?.text ?? "Zum Stammbaum"}
        onClick={() => (zurueck ? void navigiere(zurueck.schritte) : void navigiere(`/baum/${mitteId}`, { replace: true }))}
      >
        <ArrowLeft />
      </Button>
      <h1 className="min-w-0 flex-1 text-lg leading-tight font-semibold">Ganzer Stammbaum</h1>
      <Button variant="ghost" size="icon" className="shrink-0 aria-pressed:text-primary" aria-label="Überblick" aria-pressed={ueberblick} onClick={onUeberblick}><Map /></Button>
      <Button variant="ghost" size="icon" className="shrink-0 aria-expanded:text-primary" aria-label="Richtung, Poster, Zeichenerklärung" aria-expanded={offen} onClick={() => setzeOffen(!offen)}><Settings2 /></Button>
      {offen && (
        <div className="absolute inset-x-0 top-full flex max-h-[65dvh] flex-wrap items-center gap-x-4 gap-y-3 overflow-y-auto border-b bg-card p-3 shadow-md">{children}</div>
      )}
    </div>
  );
}

// Direkt am Element, aus demselben Grund wie in `useAusschnitt`.
function zeichneRahmen(rahmen: SVGRectElement | null, { x, y, breite, hoehe }: Ausschnitt) {
  if (!rahmen) return;
  for (const [name, wert] of Object.entries({ x, y, width: breite, height: hoehe })) rahmen.setAttribute(name, String(wert));
}

interface UeberblickProps {
  /** Am Handy ein schmaler Streifen, so flach, wie der Stammbaum breit ist. */
  schmal: boolean;
  /** Dann ist das Bild hoch statt breit und steht links daneben. */
  liegend: boolean;
  bild: Baumbild;
  seiten: ReadonlyMap<string, Elternseite>;
  sichtbar: React.RefObject<SVGRectElement | null>;
  onZeige: (stelle: { x: number; y: number }) => void;
}

/** Kleines Bild des Ganzen; ein Klick springt an die Stelle. Für die Tastatur reicht das große Bild darunter. */
function Ueberblick({ schmal, liegend, bild: { kaesten, rahmen }, seiten, sichtbar, onZeige }: UeberblickProps) {
  const springe = (e: PointerEvent<SVGSVGElement>) => {
    if (e.type === "pointermove" && !e.buttons) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    onZeige(p);
  };
  return (
    <svg
      aria-hidden="true"
      viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
      style={schmal && !liegend ? { aspectRatio: rahmen.breite / rahmen.hoehe } : undefined}
      className={cn(
        "shrink-0 cursor-pointer touch-none border-baumlinie/50 bg-baumflaeche",
        schmal ? (liegend ? "w-12 self-stretch border-r p-1" : "box-content max-h-20 w-[calc(100%-0.5rem)] border-b p-1") : cn("rounded-xl border p-1.5", liegend ? "w-28 self-stretch" : "h-28 w-full"),
      )}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        springe(e);
      }}
      onPointerMove={springe}
    >
      {kaesten.map((k) => (
        <rect
          key={k.schluessel}
          x={k.x - KLEINER_KASTEN.breite / 2}
          y={k.y - KLEINER_KASTEN.hoehe / 2}
          width={KLEINER_KASTEN.breite}
          height={KLEINER_KASTEN.hoehe}
          className={{ vater: "fill-vaterseite", mutter: "fill-mutterseite", beide: "fill-beideseiten", keine: "fill-baumlinie/60" }[seiten.get(k.personId) ?? "keine"]}
        />
      ))}
      <rect ref={sichtbar} className="fill-primary/15 stroke-primary" strokeWidth={3} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
