import { useSyncExternalStore } from "react";

/** So oft höchstens nachsehen; beim Zurückkehren in die App und solange sie offen ist. */
const ABSTAND = 10 * 60_000;

const skript = (seite: Document) => seite.querySelector('script[type="module"][src*="assets/"]')?.getAttribute("src");

let neu = false;
let zuletzt = Date.now();
const zuhoerer = new Set<() => void>();

/** Der Name der Hauptdatei ändert sich mit jeder Fassung. */
async function sieh() {
  if (neu || document.visibilityState !== "visible" || Date.now() - zuletzt < ABSTAND) return;
  zuletzt = Date.now();
  try {
    // Der Zusatz geht am Speicher für „Ohne Internet“ vorbei, der nur die geladene Fassung kennt.
    const antwort = await fetch(`${import.meta.env.BASE_URL}?fassung=${zuletzt}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!antwort.ok) return;
    const [hier, dort] = [skript(document), skript(new DOMParser().parseFromString(await antwort.text(), "text/html"))];
    neu = !!hier && !!dort && hier !== dort;
    if (neu) zuhoerer.forEach((ruf) => ruf());
  } catch {
    // Ohne Internet beim nächsten Mal.
  }
}

function beobachte(ruf: () => void) {
  zuhoerer.add(ruf);
  const rufe = () => void sieh();
  const takt = setInterval(rufe, 60_000);
  document.addEventListener("visibilitychange", rufe);
  return () => {
    zuhoerer.delete(ruf);
    clearInterval(takt);
    document.removeEventListener("visibilitychange", rufe);
  };
}

export const useNeueFassung = () => useSyncExternalStore(beobachte, () => neu);
