import type { ZoomTransform } from "d3";
import { Printer, Settings2 } from "lucide-react";
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { Anfangshinweis, Details, Ergaenzen, Kaestchen, Legende, Linien, Mittenknoepfe, Paare, Zoomleiste } from "@/components/Baumteile";
import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { Richtungswahl } from "@/components/Richtungswahl";
import { Button } from "@/components/ui/button";
import { useAusschnitt, type Ausschnitt } from "@/lib/ausschnitt";
import { hinweisErledigt } from "@/lib/hinweis";
import { useRichtung } from "@/lib/richtung";
import { useSchmal } from "@/lib/schmal";
import type { Baumbild } from "@/model/baumlayout";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import { cn } from "@/lib/utils";
import { istLiegend, RICHTUNGEN, type Richtung } from "@/model/richtung";
import { elternseiten, type Elternseite } from "@/model/seiten";
import type { Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { kurzName } from "@/model/abfragen";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel } from "@/stand/weg";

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
  const [gewaehltId, setzeGewaehltId] = useGemerkt<string | undefined>("gewaehlt", undefined);
  const [neu, setzeNeu] = useState<Bezug>();
  const gemerkt = useMerkzettel<ZoomTransform>(`ausschnitt ${richtung}`);
  const bild = useMemo(() => berechneGesamtbild(baum, mitteId, !!gast, richtung), [baum, mitteId, gast, richtung]);
  const seiten = useMemo(() => elternseiten(baum, mitteId), [baum, mitteId]);
  const sichtbar = useRef<SVGRectElement>(null);
  const { flaeche, ebene, passeEin, vergroessere, zeige } = useAusschnitt(bild, {
    kleinster: 0.05,
    gemerkt,
    onAusschnitt: (a) => zeichneRahmen(sichtbar.current, a),
  });
  const gewaehlt = gewaehltId ? baum.personen[gewaehltId] : undefined;

  const einstellungen = (
    <>
      <Richtungswahl className="lg:ml-auto" />
      <Button asChild variant="outline" className="border-input bg-card">
        <Link to="/poster"><Printer aria-hidden="true" />Als Poster drucken</Link>
      </Button>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {seiten.size > 0 && <p>Von {kurzName(baum.personen[mitteId]!)} aus:</p>}
        <Legende seiten={seiten} bild={bild} baum={baum} />
      </div>
    </>
  );
  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem-1px)] lg:flex-none lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 lg:p-5">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-xl font-semibold sm:text-3xl">Ganzer Stammbaum</h1>
          <p className="text-muted-foreground">{bild.kaesten.length} Personen, die ältesten {RICHTUNGEN.find((r) => r.wert === richtung)!.aelteste}</p>
          {/* Am Handy zugeklappt, damit gleich der Stammbaum zu sehen ist. */}
          {schmal ? (
            <details className="w-full">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-medium text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
                <Settings2 aria-hidden="true" className="size-5" />
                Richtung, Poster, Zeichenerklärung
              </summary>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-2">{einstellungen}</div>
            </details>
          ) : einstellungen}
        </div>
        <div className={cn("flex min-h-0 flex-1 gap-3", !liegend && "flex-col")}>
          <Ueberblick liegend={liegend} bild={bild} seiten={seiten} sichtbar={sichtbar} onZeige={zeige} />
          <div
            ref={flaeche}
            role="group"
            aria-label="Ganzer Stammbaum, mit der Maus oder dem Finger verschiebbar"
            className="relative h-[calc(100dvh-26rem)] min-h-80 min-w-0 flex-1 cursor-grab touch-none overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche active:cursor-grabbing lg:h-auto lg:min-h-0 lg:flex-1"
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
                  }}
                  onFokus={() => zeige(k)}
                />
              ))}
              <Paare bild={bild} onFokus={zeige} />
              <Mittenknoepfe kaesten={bild.kaesten} mass={KLEINER_KASTEN} name="Zweig zeigen" onFokus={zeige} />
              {gewaehlt && <Ergaenzen bild={bild} person={gewaehlt} richtung={richtung} mass={KLEINER_KASTEN} onNeu={setzeNeu} />}
            </div>
            <Anfangshinweis schmal={schmal} />
            <Zoomleiste schmal={schmal && liegend} vergroessere={vergroessere} passeEin={passeEin} />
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

// Direkt am Element, aus demselben Grund wie in `useAusschnitt`.
function zeichneRahmen(rahmen: SVGRectElement | null, { x, y, breite, hoehe }: Ausschnitt) {
  if (!rahmen) return;
  for (const [name, wert] of Object.entries({ x, y, width: breite, height: hoehe })) rahmen.setAttribute(name, String(wert));
}

interface UeberblickProps {
  /** Dann ist das Bild hoch statt breit und steht links daneben. */
  liegend: boolean;
  bild: Baumbild;
  seiten: ReadonlyMap<string, Elternseite>;
  sichtbar: React.RefObject<SVGRectElement | null>;
  onZeige: (stelle: { x: number; y: number }) => void;
}

/** Kleines Bild des Ganzen; ein Klick springt an die Stelle. Für die Tastatur reicht das große Bild darunter. */
function Ueberblick({ liegend, bild: { kaesten, rahmen }, seiten, sichtbar, onZeige }: UeberblickProps) {
  const springe = (e: PointerEvent<SVGSVGElement>) => {
    if (e.type === "pointermove" && !e.buttons) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    onZeige(p);
  };
  return (
    <svg
      aria-hidden="true"
      viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
      className={cn("shrink-0 cursor-pointer touch-none rounded-xl border border-baumlinie/50 bg-baumflaeche p-1.5", liegend ? "w-16 self-stretch lg:w-28" : "h-28 w-full")}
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
          className={{ vater: "fill-vaterseite", mutter: "fill-mutterseite", keine: "fill-baumlinie/60" }[seiten.get(k.personId) ?? "keine"]}
        />
      ))}
      <rect ref={sichtbar} className="fill-primary/15 stroke-primary" strokeWidth={3} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
