import type { ZoomTransform } from "d3";
import { useMemo, useRef, type PointerEvent } from "react";
import { Navigate, useSearchParams } from "react-router";
import { Details, Kaestchen, Legende, Linien, Paare, Zoomleiste } from "@/components/Baumteile";
import { useAusschnitt, type Ausschnitt } from "@/lib/ausschnitt";
import { useSchmal } from "@/lib/schmal";
import type { Baumbild } from "@/model/baumlayout";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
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
  if (!Object.keys(baum.personen).length) return <Navigate to="/" replace />;
  const gesucht = suche.get("person") ?? "";
  return <Gesamt baum={baum} mitteId={gesucht in baum.personen ? gesucht : startpersonId(baum)!} />;
}

function Gesamt({ baum, mitteId }: { baum: Stammbaum; mitteId: string }) {
  const { gast } = useStand();
  const schmal = useSchmal();
  const [gewaehltId, setzeGewaehltId] = useGemerkt<string | undefined>("gewaehlt", undefined);
  const gemerkt = useMerkzettel<ZoomTransform>("ausschnitt");
  const bild = useMemo(() => berechneGesamtbild(baum, mitteId, !!gast), [baum, mitteId, gast]);
  const seiten = useMemo(() => elternseiten(baum, mitteId), [baum, mitteId]);
  const sichtbar = useRef<SVGRectElement>(null);
  const { flaeche, ebene, passeEin, vergroessere, zeige } = useAusschnitt(bild, {
    kleinster: 0.05,
    gemerkt,
    onAusschnitt: (a) => zeichneRahmen(sichtbar.current, a),
  });
  const gewaehlt = gewaehltId ? baum.personen[gewaehltId] : undefined;

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-3.5rem-1px)] lg:flex-none lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 lg:p-5">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <h1 className="text-xl font-semibold sm:text-3xl">Ganzer Stammbaum</h1>
          <p className="text-muted-foreground">{bild.kaesten.length} Personen, die ältesten Generationen oben</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {seiten.size > 0 && <p>Von {kurzName(baum.personen[mitteId]!)} aus:</p>}
            <Legende seiten={seiten} bild={bild} baum={baum} />
          </div>
        </div>
        <Ueberblick bild={bild} seiten={seiten} sichtbar={sichtbar} onZeige={zeige} />
        <div
          ref={flaeche}
          role="group"
          aria-label="Ganzer Stammbaum, mit der Maus oder dem Finger verschiebbar"
          className="relative h-[calc(100dvh-23.5rem)] min-h-80 cursor-grab touch-none overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche active:cursor-grabbing lg:h-auto lg:min-h-0 lg:flex-1"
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
                onKlick={() => setzeGewaehltId(k.personId)}
                onFokus={() => zeige(k)}
              />
            ))}
            <Paare bild={bild} onFokus={zeige} />
          </div>
          <Zoomleiste vergroessere={vergroessere} passeEin={passeEin} />
        </div>
      </div>
      {gewaehlt && (
        <Details
          key={gewaehlt.id}
          person={gewaehlt}
          istMitte={false}
          oeffnen="Nur diesen Zweig zeigen"
          onZu={() => setzeGewaehltId(undefined)}
        />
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
  bild: Baumbild;
  seiten: ReadonlyMap<string, Elternseite>;
  sichtbar: React.RefObject<SVGRectElement | null>;
  onZeige: (stelle: { x: number; y: number }) => void;
}

/** Kleines Bild des Ganzen; ein Klick springt an die Stelle. Für die Tastatur reicht das große Bild darunter. */
function Ueberblick({ bild: { kaesten, rahmen }, seiten, sichtbar, onZeige }: UeberblickProps) {
  const springe = (e: PointerEvent<SVGSVGElement>) => {
    if (e.type === "pointermove" && !e.buttons) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    onZeige(p);
  };
  return (
    <svg
      aria-hidden="true"
      viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
      className="h-28 w-full shrink-0 cursor-pointer touch-none rounded-xl border border-baumlinie/50 bg-baumflaeche p-1.5"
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
