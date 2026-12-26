import { useSyncExternalStore } from "react";

/** Zu jedem Profil gehört ein Satz Farben in index.css. */
export const PROFILE = ["hell", "warm", "wald", "alpenblau", "weinrot", "lavendel", "foto", "dunkel", "nacht", "kontrast"] as const;
export type Farben = (typeof PROFILE)[number] | "geraet";
export type Groesse = "kompakt" | "klein" | "mittel" | "normal" | "gross" | "sehrgross";
/** Farben und Größe für dieses Gerät. Sie gehören nicht zum Stammbaum: Jeder stellt sie sich selbst ein. */
export interface Anzeige {
  farben: Farben;
  groesse: Groesse;
}

const SCHLUESSEL = "anzeige";
const FASSUNG = 2;
export const FAKTOR: Record<Groesse, number> = { kompakt: 16 / 18, klein: 16.5 / 18, mittel: 17 / 18, normal: 1, gross: 1.2, sehrgross: 1.4 };
const FARBEN: Farben[] = [...PROFILE, "geraet"];

const MAUS = "maus";
const liesMaus = () => {
  try {
    return localStorage.getItem(MAUS) === "1";
  } catch {
    return false;
  }
};
let mausGesehen = liesMaus();
/** Am Handy passt sonst zu wenig auf den Schirm. Gemessen am Gerät, nicht am Fenster: Drehen und die Tastatur ändern nichts. */
const istHandy = () => window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
/**
 * Laptop und PC, auch mit Touchscreen: Der meldet manchmal nur den Finger, obwohl eine Maus da ist. Darum zählt auch,
 * ob sich hier schon einmal eine Maus bewegt hat. Ein Tablet ohne Maus bleibt bei „Normal“.
 */
export const hatMaus = () => !istHandy() && (window.matchMedia("(any-pointer: fine)").matches || mausGesehen);
export const voreingestellt = (): Groesse => (istHandy() ? "kompakt" : hatMaus() ? "mittel" : "normal");

/** Nur Gewähltes; ohne Größe gilt die Voreinstellung des Geräts. */
type Gewaehlt = Partial<Anzeige>;

const lies = (): Gewaehlt => {
  try {
    const { farben, groesse, fassung } = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? "{}") as Partial<Anzeige> & { fassung?: number };
    // Früher kam „normal“ auch mit, wenn jemand nur die Farben gewählt hatte. Das zählt nicht als Wahl.
    const gewaehlt = groesse !== undefined && groesse in FAKTOR && (groesse !== "normal" || fassung === FASSUNG);
    return { ...(FARBEN.includes(farben!) && { farben }), ...(gewaehlt && { groesse }) };
  } catch {
    return {};
  }
};
const mitVorgabe = (g: Gewaehlt): Anzeige => ({ farben: g.farben ?? "hell", groesse: g.groesse ?? voreingestellt() });

let gewaehlt = lies();
let jetzt = mitVorgabe(gewaehlt);
const zuhoerer = new Set<() => void>();
const dunkel = () => window.matchMedia("(prefers-color-scheme: dark)");
const kontrast = () => window.matchMedia("(prefers-contrast: more)");

/** Setzt die Einstellung am Dokument; die Farben dazu stehen in index.css. */
function wende() {
  const { farben, groesse } = jetzt;
  const wurzel = document.documentElement;
  wurzel.dataset.farben = farben !== "geraet" ? farben : kontrast().matches ? "kontrast" : dunkel().matches ? "dunkel" : "hell";
  wurzel.dataset.groesse = groesse;
  wurzel.toggleAttribute("data-maus", hatMaus());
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
  if (!hatMaus() && !istHandy()) window.addEventListener("pointermove", merkeMaus, { passive: true });
}

/** Der Finger meldet sich als „touch“, ein Stift als „pen“; „mouse“ kommt nur von Maus und Touchpad. */
function merkeMaus(e: PointerEvent) {
  if (e.pointerType !== "mouse") return;
  window.removeEventListener("pointermove", merkeMaus);
  mausGesehen = true;
  try {
    localStorage.setItem(MAUS, "1");
  } catch {
    // Dann gilt es bis zum nächsten Laden.
  }
  setze(gewaehlt);
}

function setze(neu: Gewaehlt) {
  gewaehlt = neu;
  jetzt = mitVorgabe(neu);
  wende();
  zuhoerer.forEach((ruf) => ruf());
}

export function stelleAnzeigeEin(neu: Partial<Anzeige>) {
  setze({ ...gewaehlt, ...neu });
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify({ ...gewaehlt, fassung: FASSUNG }));
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
}

const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};
export const useAnzeige = () => useSyncExternalStore(beobachte, () => jetzt);
export const liesAnzeige = () => jetzt;
