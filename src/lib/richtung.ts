import { useSyncExternalStore } from "react";
import { RICHTUNGEN, type Richtung } from "@/model/richtung";

const SCHLUESSEL = "richtung";
const zuhoerer = new Set<() => void>();

const lies = (): Richtung => {
  try {
    const wert = localStorage.getItem(SCHLUESSEL);
    return RICHTUNGEN.find((r) => r.wert === wert)?.wert ?? "runter";
  } catch {
    return "runter";
  }
};
let jetzt = lies();

/** Gilt je Gerät, wie Farben und Größe: Am Stammbaum selbst ändert sich nichts. */
export function stelleRichtungEin(richtung: Richtung) {
  jetzt = richtung;
  try {
    localStorage.setItem(SCHLUESSEL, richtung);
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
  zuhoerer.forEach((ruf) => ruf());
}

const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};
export const useRichtung = () => useSyncExternalStore(beobachte, () => jetzt);
