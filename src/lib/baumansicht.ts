import { useSyncExternalStore } from "react";

/** Wie der Stammbaum einer Person am PC aussieht: Kästchen oder die Familie wie am Handy. Gilt je Gerät. */
export type Baumform = "baum" | "familie";
const SCHLUESSEL = "baumform";
let jetzt: Baumform = lies();
const zuhoerer = new Set<() => void>();

function lies(): Baumform {
  try {
    return localStorage.getItem(SCHLUESSEL) === "familie" ? "familie" : "baum";
  } catch {
    return "baum";
  }
}

export function waehleBaumform(form: Baumform) {
  jetzt = form;
  zuhoerer.forEach((ruf) => ruf());
  try {
    localStorage.setItem(SCHLUESSEL, form);
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
}

export const useBaumform = () =>
  useSyncExternalStore(
    (ruf) => {
      zuhoerer.add(ruf);
      return () => zuhoerer.delete(ruf);
    },
    () => jetzt,
  );
