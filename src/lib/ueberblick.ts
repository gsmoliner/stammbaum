import { useSyncExternalStore } from "react";

/** Ob am Handy über dem ganzen Stammbaum der kleine Überblick steht. Gilt je Gerät. */
const SCHLUESSEL = "ueberblick";
const zuhoerer = new Set<() => void>();

const lies = (): boolean => {
  try {
    return localStorage.getItem(SCHLUESSEL) !== "aus";
  } catch {
    return true;
  }
};
let an = lies();

export function schalteUeberblick() {
  an = !an;
  try {
    localStorage.setItem(SCHLUESSEL, an ? "an" : "aus");
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
  zuhoerer.forEach((ruf) => ruf());
}

const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};
export const useUeberblick = () => useSyncExternalStore(beobachte, () => an);
