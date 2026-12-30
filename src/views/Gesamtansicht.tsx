import type { ZoomTransform } from "d3";
import { Printer } from "lucide-react";
import { memo, useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type PointerEvent, type RefObject } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { Ansichtsmenue, Schalterzeile } from "@/components/Ansichtsmenue";
import { Anfangshinweis, Details, Doppelt, Elternschilder, Ergaenzen, Kaestchen, KNOPFREIHE, Legende, Linien, Paare, Zoomknoepfe, Zoomleiste, Zweigknopf } from "@/components/Baumteile";
import { Baumkopf, Baumleiste, Baumsuche, LEISTENKNOPF, VOLLBILD } from "@/components/Baumkopf";
import { ImBaumHinzufuegen } from "@/components/ImBaumHinzufuegen";
import type { Bezug } from "@/components/PersonHinzufuegen";
import { Elternwahl } from "@/components/Elternwahl";
import { Getrenntwahl } from "@/components/Getrenntwahl";
import { Partnerwahl } from "@/components/Partnerwahl";
import { Richtungswahl } from "@/components/Richtungswahl";
import { Button } from "@/components/ui/button";
import { useAusschnitt, type Ausschnitt } from "@/lib/ausschnitt";
import { PC } from "@/lib/baumrahmen";
import { useBaumsicht } from "@/lib/baumsicht";
import { schalteUeberblick, useGetrennt, useUeberblick, useUebereinander } from "@/lib/geraeteschalter";
import { hinweisErledigt } from "@/lib/hinweis";
import { useRichtung } from "@/lib/richtung";
import { useFlach, useSchmal } from "@/lib/schmal";
import type { Baumbild, Kasten } from "@/model/baumlayout";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import { cn } from "@/lib/utils";
import { istLiegend, type Richtung } from "@/model/richtung";
import { elternseiten, type Elternseite } from "@/model/seiten";
import type { Person, Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel } from "@/stand/weg";

/** Alle Personen auf einem Bild. Oben ein Überblick, darunter der lesbare Ausschnitt. */
export function Gesamtansicht() {
  const { baum } = useStand();
  const [suche] = useSearchParams();
  const richtung = useRichtung();
  if (!Object.keys(baum.personen).length) return <Navigate to="/" replace />;
  const gesucht = suche.get("person") ?? "";
  const stammId = startpersonId(baum)!;
  const anfangsId = gesucht in baum.personen ? gesucht : stammId;
  return <Gesamt key={`${richtung} ${anfangsId}`} richtung={richtung} baum={baum} stammId={stammId} anfangsId={anfangsId} />;
}

interface GesamtProps {
  baum: Stammbaum;
  /** Von ihr gehen Anordnung und Farben aus, egal, wer ausgewählt ist; sonst sähe das Bild jedes Mal anders aus. */
  stammId: string;
  /** Zu Beginn ausgewählt und in der Mitte. */
  anfangsId: string;
  richtung: Richtung;
}

function Gesamt({ baum, stammId, anfangsId, richtung }: GesamtProps) {
  const { gast, mitbauen } = useStand();
  const schmal = useSchmal();
  const liegend = istLiegend(richtung);
  const sicht = useBaumsicht();
  const flach = useFlach();
  const ueberblick = useUeberblick();
  const getrennt = useGetrennt();
  const uebereinander = useUebereinander();
  // Schlüssel des Kästchens: Nach Familien getrennt kann eine Person zweimal da sein.
  const [gewaehltesKasten, setzeGewaehlt] = useGemerkt<string | undefined>("gewaehlt", undefined);
  const [mitDetails, setzeMitDetails] = useGemerkt("details", !schmal);
  const [neu, setzeNeu] = useState<Bezug>();
  const hinzu = mitbauen?.fuelle ?? setzeNeu;
  const gemerkt = useMerkzettel<ZoomTransform>(`ausschnitt ${richtung}${getrennt ? " getrennt" : ""}${uebereinander ? " übereinander" : ""}`);
  const gesamt = useMemo(() => berechneGesamtbild(sicht, stammId, !!gast, richtung, getrennt, uebereinander), [sicht, stammId, gast, richtung, getrennt, uebereinander]);
  const bild = useMemo(() => {
    const kasten = gesamt.kaesten.find((k) => k.personId === anfangsId);
    return kasten ? { ...gesamt, mitte: { x: kasten.x, y: kasten.y } } : gesamt;
  }, [gesamt, anfangsId]);
  const kastenVon = (id: string) => {
    const seine = bild.kaesten.filter((k) => k.personId === id);
    return seine.find((k) => k.doppelt?.hier === "eltern") ?? seine[0];
  };
  const gewaehlterKasten = bild.kaesten.find((k) => k.schluessel === gewaehltesKasten) ?? kastenVon(anfangsId);
  const sichtbar = useRef<SVGRectElement>(null);
  const { flaeche, ebene, passeEin, vergroessere, zeige, springeZu, zeigeUeberDetails } = useAusschnitt(bild, {
    kleinster: 0.05,
    ...(schmal && { rand: 12, unten: KNOPFREIHE }),
    gemerkt,
    bezug: gewaehlterKasten,
    onAusschnitt: (a) => zeichneRahmen(sichtbar.current, a, bild.rahmen),
  });
  const [gefunden, setzeGefunden] = useGemerkt<string | undefined>("gefunden", undefined);
  const suche = ({ id }: Person) => {
    const kasten = kastenVon(id);
    if (kasten) springe(kasten);
  };
  const springe = (kasten: Kasten) => {
    setzeGewaehlt(kasten.schluessel);
    // Am Handy läge sonst das halbe Bild dahinter.
    if (schmal) setzeMitDetails(false);
    setzeGefunden(kasten.schluessel);
    springeZu(kasten);
  };
  const ausgewaehlt = baum.personen[gewaehlterKasten?.personId ?? anfangsId]!;
  // Nur die Farben folgen der Auswahl; angeordnet wird immer von der Stammperson aus, sonst spränge das Bild.
  // Sie kommen einen Augenblick nach der Auswahl selbst, denn bei großen Stammbäumen wechseln Hunderte Kästchen die Farbe.
  const farbenVon = useDeferredValue(ausgewaehlt.id);
  const seiten = useMemo(() => elternseiten(sicht, farbenVon), [sicht, farbenVon]);
  const gewaehlt = gewaehlterKasten && mitDetails ? ausgewaehlt : undefined;
  const verfolgt = useMemo(() => (gewaehlt ? linienVon(bild, gewaehlt) : undefined), [bild, gewaehlt]);

  const griffe = useRef<Griffe>({ klick: () => {}, fokus: () => {} });
  useLayoutEffect(() => {
    griffe.current = {
      klick: (k) => {
        if (mitbauen?.eigene.has(k.personId) && !mitbauen.weiter) return mitbauen.zeige(k.personId);
        setzeGewaehlt(k.schluessel);
        setzeMitDetails(true);
        setzeGefunden(undefined);
        hinweisErledigt();
        if (schmal) zeigeUeberDetails(k, KLEINER_KASTEN.hoehe);
      },
      fokus: zeige,
    };
  });

  const legende = { person: ausgewaehlt, seiten, bild, baum, uebrige: true };
  const zahl = `${Object.keys((mitbauen?.echt ?? baum).personen).length} Personen`;
  return (
    <div className={schmal ? VOLLBILD : PC.aussen}>
      <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !schmal && PC.spalte)}>
        {schmal ? (
          <Baumkopf aktiv="ganz" person={ausgewaehlt} titel="Ganzer Stammbaum" onSuche={suche}>
            <Richtungswahl zeile />
            <Schalterzeile name="Überblick zeigen" hinweis={`Alle ${zahl} klein über dem Bild.`} an={ueberblick} onAn={schalteUeberblick} />
            <Getrenntwahl zeile />
            <Partnerwahl zeile />
            <Elternwahl zeile />
            <div className="grid gap-3 py-3">
              <Button asChild variant="outline" className="border-input bg-card">
                <Link to="/poster"><Printer aria-hidden="true" />Als Poster drucken</Link>
              </Button>
              <Legende {...legende} />
            </div>
          </Baumkopf>
        ) : (
          <Baumleiste
            aktiv="ganz"
            person={ausgewaehlt}
            className={PC.leiste}
            zahl={zahl}
            erklaerung={<Legende {...legende} />}
          >
            <Baumsuche ohne={[ausgewaehlt.id]} onWahl={suche} />
            <Ansichtsmenue>
              <Richtungswahl zeile />
              <Getrenntwahl zeile />
              <Partnerwahl zeile />
              <Elternwahl zeile />
            </Ansichtsmenue>
            <Button asChild variant="outline" className={LEISTENKNOPF}>
              <Link to="/poster" aria-label="Als Poster drucken"><Printer aria-hidden="true" />Poster</Link>
            </Button>
          </Baumleiste>
        )}
        <div className={schmal ? "contents" : PC.bild}>
          <div className={cn("relative flex min-h-0 flex-1", !schmal && "gap-3 flach:gap-2", !liegend && !flach && "flex-col")}>
            {flach && <Zoomleiste daneben vergroessere={vergroessere} passeEin={passeEin} />}
            {(ueberblick || !schmal) && <Ueberblick auswahlId={ausgewaehlt.id} schmal={schmal} ecke={flach} liegend={liegend} bild={bild} seiten={seiten} sichtbar={sichtbar} onZeige={zeige} />}
            <div
              ref={flaeche}
              role="group"
              aria-label="Ganzer Stammbaum, mit der Maus oder dem Finger verschiebbar"
              className={cn("relative min-h-0 min-w-0 flex-1 cursor-grab touch-none overflow-hidden bg-baumflaeche active:cursor-grabbing", !schmal && "rounded-xl border border-baumlinie/50")}
              // Der Browser würde beim Weiterspringen mit der Tabulatortaste sonst selbst verschieben.
              onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
            >
              <div ref={ebene} className="absolute top-0 left-0 origin-top-left">
                <Linien bild={bild} hervor={verfolgt} />
                {bild.kaesten.map((k) => (
                  <Kastenfeld
                    key={k.schluessel}
                    kasten={k}
                    person={baum.personen[k.personId]!}
                    seite={seiten.get(k.personId)}
                    offen={mitbauen?.eigene.has(k.personId) ? mitbauen.marke(k.personId) : undefined}
                    ohneWohnort={schmal}
                    gewaehlt={gewaehlterKasten ? k === gewaehlterKasten : k.personId === ausgewaehlt.id}
                    gefunden={k.schluessel === gefunden}
                    griffe={griffe}
                  />
                ))}
                <Elternschilder linien={bild.linien} />
                <Paare bild={bild} onFokus={zeige} />
                <Doppelt bild={bild} onSprung={springe} onFokus={zeige} />
                {gewaehlt && gewaehlterKasten && <Zweigknopf kasten={gewaehlterKasten} person={gewaehlt} richtung={richtung} onFokus={zeige} />}
                {gewaehlt && <Ergaenzen bild={bild} person={gewaehlt} richtung={richtung} mass={KLEINER_KASTEN} onNeu={hinzu} />}
              </div>
              {!flach && <Anfangshinweis schmal={schmal} />}
              {schmal ? <Zoomknoepfe vergroessere={vergroessere} passeEin={passeEin} /> : !flach && <Zoomleiste vergroessere={vergroessere} passeEin={passeEin} />}
            </div>
          </div>
          {flach && <Anfangshinweis flach />}
        </div>
      </div>
      {gewaehlt && (
        <Details
          key={gewaehlt.id}
          person={gewaehlt}
          istMitte={false}
          onNeu={hinzu}
          oeffnen="Nur diesen Zweig zeigen"
          onZu={() => setzeMitDetails(false)}
        />
      )}
      {neu && <ImBaumHinzufuegen bezug={neu} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}

interface Griffe {
  klick: (kasten: Kasten) => void;
  fokus: (kasten: Kasten) => void;
}

/** Zeichnet nur neu, was sich ändert: Bei einem Klick sind das zwei Kästchen und nicht alle. Darum die Griffe als Ref. */
const Kastenfeld = memo(function Kastenfeld({ griffe, ...rest }: Omit<ComponentProps<typeof Kaestchen>, "onKlick" | "onFokus" | "klein"> & { griffe: RefObject<Griffe> }) {
  return <Kaestchen klein {...rest} onKlick={() => griffe.current.klick(rest.kasten)} onFokus={() => griffe.current.fokus(rest.kasten)} />;
});

/** Die Linien zu Eltern, Partnern und Kindern einer Person. */
const linienVon = ({ linien }: Baumbild, { id, familienIds, elternFamilieId, weitereElternFamilieId }: Person): ReadonlySet<string> =>
  new Set(
    linien
      .filter((l) => l.kindId === id || familienIds.includes(l.familieId ?? "") || (l.art !== "kind" && l.familieId && [elternFamilieId, weitereElternFamilieId].includes(l.familieId)))
      .map((l) => l.schluessel),
  );

// Direkt am Element, aus demselben Grund wie in `useAusschnitt`.
function zeichneRahmen(rahmen: SVGRectElement | null, { x, y, breite, hoehe }: Ausschnitt, ganz: Ausschnitt) {
  if (!rahmen) return;
  const alles = x <= ganz.x && y <= ganz.y && x + breite >= ganz.x + ganz.breite && y + hoehe >= ganz.y + ganz.hoehe;
  rahmen.ownerSVGElement!.toggleAttribute("data-alles", alles);
  for (const [name, wert] of Object.entries({ x, y, width: breite, height: hoehe })) rahmen.setAttribute(name, String(wert));
}

interface UeberblickProps {
  auswahlId: string;
  /** Am Handy ein schmaler Streifen, so flach, wie der Stammbaum breit ist. */
  schmal: boolean;
  /** Bei wenig Höhe klein in der Ecke des Bildes, und nur, solange nicht ohnehin alles zu sehen ist. */
  ecke: boolean;
  /** Dann ist das Bild hoch statt breit und steht links daneben. */
  liegend: boolean;
  bild: Baumbild;
  seiten: ReadonlyMap<string, Elternseite>;
  sichtbar: React.RefObject<SVGRectElement | null>;
  onZeige: (stelle: { x: number; y: number }) => void;
}

/** Kleines Bild des Ganzen; ein Klick springt an die Stelle. Für die Tastatur reicht das große Bild darunter. */
function Ueberblick({ auswahlId, schmal, ecke, liegend, bild: { kaesten, rahmen }, seiten, sichtbar, onZeige }: UeberblickProps) {
  const springe = (e: PointerEvent<SVGSVGElement>) => {
    if (e.type === "pointermove" && !e.buttons) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    onZeige(p);
  };
  const form = rahmen.breite / rahmen.hoehe;
  const [breite, hoehe] = liegend ? [5, 11] : [16, 4.5];
  return (
    <svg
      aria-hidden="true"
      data-ueberblick=""
      viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
      style={ecke ? { width: `${Math.min(breite, hoehe * form)}rem`, height: `${Math.min(hoehe, breite / form)}rem` } : schmal && !liegend ? { aspectRatio: form } : undefined}
      className={cn(
        "shrink-0 cursor-pointer touch-none border-baumlinie/50 bg-baumflaeche",
        schmal ? (liegend ? "w-12 self-stretch border-r p-1" : "box-content max-h-[min(5rem,15dvh)] w-[calc(100%-0.5rem)] border-b p-1") : "rounded-xl border p-1.5",
        !schmal && (ecke ? "absolute right-2 bottom-2 z-10 box-content min-h-6 min-w-6 bg-card shadow-md data-alles:hidden" : liegend ? "w-28 self-stretch" : "h-28 w-full"),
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
      {/* Größer als die übrigen und mit hellem Rand, sonst ginge sie unter Hunderten verloren. */}
      {kaesten.filter((k) => k.personId === auswahlId).map((k) => (
        <rect
          key={k.schluessel}
          x={k.x - KLEINER_KASTEN.breite}
          y={k.y - KLEINER_KASTEN.hoehe}
          width={KLEINER_KASTEN.breite * 2}
          height={KLEINER_KASTEN.hoehe * 2}
          className="fill-primary stroke-card"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
