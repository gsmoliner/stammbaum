import { useSyncExternalStore } from "react";

/** Farben und Größe für dieses Gerät. Sie gehören nicht zum Stammbaum: Jeder stellt sie sich selbst ein. */
/** Zu jedem Profil gehört ein Satz Farben in index.css. */
export const PROFILE = ["hell", "warm", "wald", "alpenblau", "weinrot", "lavendel", "foto", "dunkel", "nacht", "kontrast"] as const;
export type Farben = (typeof PROFILE)[number] | "geraet";
export type Groesse = "normal" | "gross" | "sehrgross";
export interface Anzeige {
  farben: Farben;
  groesse: Groesse;
}

const SCHLUESSEL = "anzeige";
export const FAKTOR: Record<Groesse, number> = { normal: 1, gross: 1.2, sehrgross: 1.4 };
const FARBEN: Farben[] = [...PROFILE, "geraet"];

const lies = (): Anzeige => {
  try {
    const { farben, groesse } = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? "{}") as Partial<Anzeige>;
    return { farben: FARBEN.includes(farben!) ? farben! : "hell", groesse: groesse! in FAKTOR ? groesse! : "normal" };
  } catch {
    return { farben: "hell", groesse: "normal" };
  }
};

let jetzt = lies();
const zuhoerer = new Set<() => void>();
const dunkel = () => window.matchMedia("(prefers-color-scheme: dark)");
const kontrast = () => window.matchMedia("(prefers-contrast: more)");

/** Setzt die Einstellung am Dokument; die Farben dazu stehen in index.css. */
function wende() {
  const { farben, groesse } = jetzt;
  const wurzel = document.documentElement;
  wurzel.dataset.farben = farben !== "geraet" ? farben : kontrast().matches ? "kontrast" : dunkel().matches ? "dunkel" : "hell";
  wurzel.style.setProperty("--groesse", String(FAKTOR[groesse]));
  const grund = getComputedStyle(wurzel).getPropertyValue("--background").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", grund);
}

/** Vor dem ersten Zeichnen rufen, damit nichts umspringt. */
export function richteAnzeigeEin() {
  wende();
  for (const abfrage of [dunkel(), kontrast()]) abfrage.addEventListener("change", wende);
  // Auch andere offene Fenster ziehen mit.
  window.addEventListener("storage", (e) => {
    if (e.key === SCHLUESSEL) setze(lies());
  });
}

function setze(neu: Anzeige) {
  jetzt = neu;
  wende();
  zuhoerer.forEach((ruf) => ruf());
}

export function stelleAnzeigeEin(neu: Partial<Anzeige>) {
  setze({ ...jetzt, ...neu });
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(jetzt));
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
}

const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};
export const useAnzeige = () => useSyncExternalStore(beobachte, () => jetzt);
