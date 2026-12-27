import { useSyncExternalStore } from "react";

/** Welche Abschnitte von „Familie in Zahlen“ ausgeblendet sind. Gilt je Gerät; gemerkt wird das Ausgeblendete, damit Neues von selbst erscheint. */
const SCHLUESSEL = "zahlen-ausgeblendet";
const zuhoerer = new Set<() => void>();
let ausgeblendet = lies();

function lies(): ReadonlySet<string> {
  try {
    return new Set((localStorage.getItem(SCHLUESSEL) ?? "").split(" ").filter(Boolean));
  } catch {
    return new Set();
  }
}

export function zeigeAbschnitt(id: string, an: boolean) {
  const neu = new Set(ausgeblendet);
  if (an) neu.delete(id);
  else neu.add(id);
  ausgeblendet = neu;
  try {
    localStorage.setItem(SCHLUESSEL, [...neu].join(" "));
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
  zuhoerer.forEach((ruf) => ruf());
}

const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};
export const useAusgeblendet = () => useSyncExternalStore(beobachte, () => ausgeblendet);
