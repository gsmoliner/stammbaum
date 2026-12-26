import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { Abschnitt, Hofansicht } from "@/model/hoefe";

/** Auch bei Farbfehlsichtigkeit unterscheidbar; `schrift` steht darauf, gleich in allen Farbprofilen. */
export const FARBEN = [
  { voll: "#17704a", schrift: "#ffffff" },
  { voll: "#d08a2a", schrift: "#1d1a14" },
  { voll: "#3b6ea5", schrift: "#ffffff" },
];
export const UEBRIGE = { voll: "#6b6657", schrift: "#ffffff" };

/** Eingetragenes voll, Geschätztes blass und gestrichelt, Lücken ohne Farbe. */
export function abschnittsfarbe(a: Pick<Abschnitt, "stand" | "familie">, farben: Map<string, number>): CSSProperties {
  if (a.stand === "offen") return { background: "var(--muted)", color: "var(--muted-foreground)", border: "2px dashed var(--input)" };
  const { voll, schrift } = FARBEN[farben.get(a.familie ?? "") ?? -1] ?? UEBRIGE;
  if (a.stand === "bestaetigt") return { background: voll, color: schrift };
  return { background: `color-mix(in srgb, ${voll} 14%, var(--card))`, color: "var(--foreground)", border: `2px dashed ${voll}` };
}

export interface Zeitachse {
  von: number;
  bis: number;
}

/** Runde Jahre rund um alles, was auf den Bändern steht. */
export function zeitachse(hoefe: Hofansicht[]): Zeitachse | undefined {
  const jahre = hoefe.flatMap((h) => h.abschnitte.flatMap((a) => [a.von, a.bis])).filter((j) => j !== undefined);
  if (!jahre.length) return undefined;
  const [von, bis] = [Math.floor(Math.min(...jahre) / 10) * 10, Math.ceil(Math.max(...jahre) / 10) * 10];
  return { von, bis: Math.max(bis, von + 50) };
}

/** Breite in Punkten und Schriftgröße, damit nur Namen auf dem Band stehen, die auch hineinpassen. */
export function useBreite() {
  const ref = useRef<HTMLDivElement>(null);
  const [mass, setzeMass] = useState({ breite: 0, schrift: 16 });
  useLayoutEffect(() => {
    const miss = () => {
      if (ref.current) setzeMass({ breite: ref.current.clientWidth, schrift: parseFloat(getComputedStyle(ref.current).fontSize) });
    };
    miss();
    const waechter = new ResizeObserver(miss);
    waechter.observe(ref.current!);
    return () => waechter.disconnect();
  }, []);
  return { ref, ...mass };
}

export const anteil = (jahr: number, { von, bis }: Zeitachse) => (100 * (jahr - von)) / (bis - von);
