import { zoomTransform } from "d3";
import { useLayoutEffect, type RefObject } from "react";
import type { Baumbild } from "@/model/baumlayout";

const DAUER = 550;
const MARKIERUNG = 3000;

interface Lage {
  mitteId: string;
  aufgeklappt: number;
  /** Wo jede Person auf der Fläche stand, in Bildschirmpunkten. */
  stellen: Map<string, { x: number; y: number }>;
}

let letzte: Lage | undefined;

function merkeLage(bild: Baumbild, mitteId: string, aufgeklappt: number, flaeche: Element): Lage {
  const t = zoomTransform(flaeche);
  const stellen = new Map<string, { x: number; y: number }>();
  for (const k of bild.kaesten) if (!k.fehlt && !stellen.has(k.personId)) stellen.set(k.personId, { x: t.applyX(k.x), y: t.applyY(k.y) });
  return { mitteId, aufgeklappt, stellen };
}

/**
 * Stellt man jemanden in die Mitte, gleiten alle Kästchen von ihrem alten an den neuen Platz, und die vorige Mitte
 * bleibt kurz markiert. Ebenso, wenn weitere Vorfahren oder Geschwister auf- und zugeklappt werden. So sieht man, woher man kommt. Direkt am Element, damit React nicht jedes Bild neu zeichnet.
 */
export function useGleiten(
  bild: Baumbild,
  mitteId: string,
  flaeche: RefObject<HTMLElement | null>,
  ebene: RefObject<HTMLElement | null>,
  aufgeklappt: number,
) {
  useLayoutEffect(() => {
    const el = flaeche.current!;
    const vorher = letzte;
    if (vorher && (vorher.mitteId !== mitteId || vorher.aufgeklappt !== aufgeklappt)) spiele(bild, vorher, mitteId, el, ebene.current!);
    return () => {
      const lage = merkeLage(bild, mitteId, aufgeklappt, el);
      letzte = lage;
      // Nur der unmittelbare Wechsel zählt, nicht die Rückkehr von einer anderen Seite.
      setTimeout(() => {
        if (letzte === lage) letzte = undefined;
      }, 100);
    };
  }, [bild, mitteId, flaeche, ebene, aufgeklappt]);
}

function spiele(bild: Baumbild, vorher: Lage, mitteId: string, flaeche: Element, ebene: HTMLElement) {
  const t = zoomTransform(flaeche);
  const elemente = new Map([...ebene.querySelectorAll<HTMLElement>("[data-person]")].map((e) => [e.dataset.person, e]));
  const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const k of bild.kaesten) {
    const e = elemente.get(k.schluessel);
    if (!e || k.fehlt) continue;
    const alt = vorher.stellen.get(k.personId);
    if (!ruhig) {
      const von = alt
        ? { transform: `translate(${(alt.x - t.applyX(k.x)) / t.k}px, ${(alt.y - t.applyY(k.y)) / t.k}px)` }
        : { opacity: 0 };
      e.animate([von, {}], { duration: DAUER, easing: "ease-in-out" });
    }
    if (k.personId === vorher.mitteId && mitteId !== vorher.mitteId) {
      const ring = { outline: "5px dashed var(--primary)", outlineOffset: "5px" };
      e.animate([ring, { ...ring, offset: 0.8 }, { outline: "5px dashed transparent", outlineOffset: "5px" }], { duration: MARKIERUNG });
    }
  }
  if (ruhig) return;
  for (const e of ebene.querySelectorAll(":scope > svg, :scope > [data-blende]")) {
    e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, {}], { duration: DAUER * 1.4 });
  }
}
