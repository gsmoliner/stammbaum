import { useSyncExternalStore } from "react";

/** Ob der Hinweis „Person anklicken …“ im Stammbaum noch nötig ist. Gilt je Gerät. */
const SCHLUESSEL = "hinweis-anklicken";
const zuhoerer = new Set<() => void>();
let offen = lies();

function lies(): boolean {
  try {
    return localStorage.getItem(SCHLUESSEL) === null;
  } catch {
    return true;
  }
}

export function hinweisErledigt() {
  if (!offen) return;
  offen = false;
  try {
    localStorage.setItem(SCHLUESSEL, "erledigt");
  } catch {
    // Dann kommt er beim nächsten Öffnen noch einmal.
  }
  zuhoerer.forEach((ruf) => ruf());
}

const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};
export const useHinweisOffen = () => useSyncExternalStore(beobachte, () => offen);
