import { select, zoom, zoomIdentity, zoomTransform, type D3ZoomEvent, type ZoomBehavior, type ZoomTransform } from "d3";
import { useCallback, useLayoutEffect, useRef, type CSSProperties } from "react";
import { FAKTOR, useAnzeige } from "@/lib/anzeige";
import type { Baumbild } from "@/model/baumlayout";

export type Ausschnitt = Baumbild["rahmen"];

interface Optionen {
  /** Wie weit sich herauszoomen lässt. */
  kleinster?: number;
  /** Kleiner beginnt die Ansicht nicht, weil die Schrift zu klein würde; dann ist nur ein Ausschnitt zu sehen. */
  startgroesse?: number;
  /** Freier Rand, oben und unten auch für die Knöpfe. */
  rand?: number;
  oben?: number;
  unten?: number;
  /** Wo der Ausschnitt zuletzt stand; ohne Angabe beginnt die Ansicht bei der mittleren Person. */
  gemerkt?: { lies: () => ZoomTransform | undefined; schreibe: (t: ZoomTransform) => void };
  /** Wohin „Ansicht zurücksetzen“ führt, etwa zur ausgewählten Person; ohne Angabe zur mittleren. */
  bezug?: { x: number; y: number };
  /** Bei jeder Bewegung: welcher Teil des Bildes gerade zu sehen ist. */
  onAusschnitt?: (sichtbar: Ausschnitt) => void;
}

/** Verschieben und Zoomen; `passeEin` zeigt alles oder, wenn das zu klein würde, die Umgebung der mittleren Person. */
export function useAusschnitt({ rahmen, mitte }: Baumbild, { kleinster = 0.25, startgroesse = 0.8, rand = 32, oben = rand, unten = 72, gemerkt, bezug, onAusschnitt }: Optionen = {}) {
  // Die Kästchen haben feste Maße; wer größer eingestellt hat, sieht sie gleich näher.
  const faktor = FAKTOR[useAnzeige().groesse];
  const flaeche = useRef<HTMLDivElement>(null);
  const ebene = useRef<HTMLDivElement>(null);
  const verhalten = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null);
  const bewegt = useRef(false);
  const { x, y, breite, hoehe } = rahmen;
  const { x: mitteX, y: mitteY } = mitte;
  const aussen = useRef({ gemerkt, bezug, onAusschnitt });
  useLayoutEffect(() => {
    aussen.current = { gemerkt, bezug, onAusschnitt };
  });

  useLayoutEffect(() => {
    // Direkt am Element statt über React-Zustand: Beim Ziehen müssen sonst alle Kästchen neu gezeichnet werden.
    verhalten.current = zoom<HTMLDivElement, unknown>()
      .scaleExtent([kleinster, 2])
      .on("zoom", ({ transform: t, sourceEvent }: D3ZoomEvent<HTMLDivElement, unknown>) => {
        if (sourceEvent) bewegt.current = true;
        ebene.current!.style.transform = `translate(${t.x}px, ${t.y}px) scale(${t.k})`;
        const el = flaeche.current!;
        // Nur Selbstgewähltes merken; sonst passt die App den Ausschnitt an das Fenster an.
        if (bewegt.current) aussen.current.gemerkt?.schreibe(t);
        aussen.current.onAusschnitt?.({ x: -t.x / t.k, y: -t.y / t.k, breite: el.clientWidth / t.k, hoehe: el.clientHeight / t.k });
      });
    const auswahl = select(flaeche.current!).call(verhalten.current).on("dblclick.zoom", null);
    return () => void auswahl.on(".zoom", null);
  }, [kleinster]);

  const passeEin = useCallback(() => {
    const el = flaeche.current!;
    const frei = { b: el.clientWidth - 2 * rand, h: el.clientHeight - oben - unten };
    const passend = Math.min(frei.b / breite, frei.h / hoehe, faktor);
    const k = Math.max(passend, startgroesse * faktor);
    // Was nicht ganz Platz hat, wird auf die ausgewählte oder die mittlere Person ausgerichtet.
    const ziel = aussen.current.bezug ?? { x: mitteX, y: mitteY };
    const mx = breite * k <= frei.b ? x + breite / 2 : begrenze(ziel.x, x + frei.b / 2 / k, x + breite - frei.b / 2 / k);
    const my = hoehe * k <= frei.h ? y + hoehe / 2 : begrenze(ziel.y, y + frei.h / 2 / k, y + hoehe - frei.h / 2 / k);
    select(el).call(
      verhalten.current!.transform,
      zoomIdentity.translate(rand + frei.b / 2 - mx * k, oben + frei.h / 2 - my * k).scale(k),
    );
    bewegt.current = false;
  }, [x, y, breite, hoehe, mitteX, mitteY, startgroesse, faktor, rand, oben, unten]);

  const begonnen = useRef(false);
  useLayoutEffect(() => {
    const alt = begonnen.current ? undefined : aussen.current.gemerkt?.lies();
    begonnen.current = true;
    if (!alt) return passeEin();
    bewegt.current = true;
    select(flaeche.current!).call(verhalten.current!.transform, alt);
  }, [passeEin]);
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
  /** Für die Suche: in die Mitte, und so nahe, dass man die Namen lesen kann. */
  const springeZu = (k: { x: number; y: number }) => {
    const el = flaeche.current!;
    const groesse = Math.max(zoomTransform(el).k, startgroesse * faktor);
    bewegt.current = true;
    select(el).call(verhalten.current!.transform, zoomIdentity.translate(el.clientWidth / 2, el.clientHeight / 2).scale(groesse).translate(-k.x, -k.y));
  };
  /** Am Handy verdecken die Details fast die untere Hälfte des Schirms: Was darunter läge, rückt darüber. */
  const zeigeUeberDetails = (k: { x: number; y: number }, kastenhoehe: number) => {
    const el = flaeche.current!;
    const t = zoomTransform(el);
    const frei = el.clientHeight - 0.48 * window.innerHeight;
    // 22: das Zeichen an der Ecke ragt über das Kästchen hinaus.
    if (t.applyY(k.y + kastenhoehe / 2 + 22) <= frei) return;
    bewegt.current = true;
    select(el).call(verhalten.current!.translateTo, k.x, k.y, [t.applyX(k.x), frei / 2]);
  };
  return { flaeche, ebene, passeEin, vergroessere, zeige, springeZu, zeigeUeberDetails };
}

function begrenze(wert: number, von: number, bis: number): number {
  return Math.min(Math.max(wert, von), bis);
}

/** Zum Drucken: das ganze Bild auf eine Seite A4 quer, unabhängig vom Ausschnitt am Bildschirm; siehe „druck“ in index.css. */
export function druckmass({ rahmen: { x, y, breite, hoehe } }: Pick<Baumbild, "rahmen">): CSSProperties {
  const k = Math.min(1020 / breite, 580 / hoehe, 1);
  return { "--druck": `translate(${-x * k}px, ${-y * k}px) scale(${k})` } as CSSProperties;
}
