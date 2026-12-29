import { useSyncExternalStore } from "react";

/** So oft höchstens nachsehen; beim Zurückkehren in die App und solange sie offen ist. */
const ABSTAND = 10 * 60_000;

const skript = (seite: Document) => seite.querySelector('script[type="module"][src*="assets/"]')?.getAttribute("src");

const hier = typeof document === "undefined" ? undefined : skript(document);

let neu = false;
/** Gleich beim Öffnen das erste Mal: Bei schlechtem Netz kommt die App sonst in der alten Fassung vom Gerät. */
let zuletzt = 0;
const zuhoerer = new Set<() => void>();

/** Hauptdatei der Fassung im Netz, wenn es eine andere ist. Ihr Name ändert sich mit jeder Fassung. */
async function andereImNetz(frist = 15_000): Promise<string | undefined> {
  // Der Zusatz geht am Speicher für „Ohne Internet“ vorbei, der nur die geladene Fassung kennt.
  const antwort = await fetch(`${import.meta.env.BASE_URL}?fassung=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(frist) });
  if (!antwort.ok) return undefined;
  const dort = skript(new DOMParser().parseFromString(await antwort.text(), "text/html"));
  return hier && dort && hier !== dort ? dort : undefined;
}

async function sieh() {
  if (neu || document.visibilityState !== "visible" || Date.now() - zuletzt < ABSTAND) return;
  zuletzt = Date.now();
  try {
    neu = !!(await andereImNetz());
    if (neu) zuhoerer.forEach((ruf) => ruf());
  } catch {
    // Ohne Internet beim nächsten Mal.
  }
}

function beobachte(ruf: () => void) {
  zuhoerer.add(ruf);
  const rufe = () => void sieh();
  rufe();
  const takt = setInterval(rufe, 60_000);
  document.addEventListener("visibilitychange", rufe);
  return () => {
    zuhoerer.delete(ruf);
    clearInterval(takt);
    document.removeEventListener("visibilitychange", rufe);
  };
}

export const useNeueFassung = () => useSyncExternalStore(beobachte, () => neu);

/**
 * So lange nichts getan, dann darf neu geladen werden. Länger als `RUHE` beim Familien-Link: Der geht 5 Minuten nach
 * der letzten Änderung hinaus und soll nicht mittendrin abbrechen.
 */
const UNBEDIENT = 8 * 60_000;
/** Kommt trotz Neuladen die alte Fassung, etwa bei schlechtem Netz vom Gerät, nicht gleich noch einmal. */
const NOCHMAL = 60 * 60_000;
const VERSUCH = "fassung-versuch";

/** Nur Seiten zum Ansehen. Neue Seiten mit Eingaben oder längeren Vorgängen sind so von selbst ausgenommen. */
const ANSICHT = /^#?\/?$|^#\/(person\/[^/]+|baum(\/[^/]+)?|personen|verwandt(\/.*)?|kette(\/.*)?|aelteste(\/.*)?|faecher(\/.*)?|zeitleiste(\/.*)?|karte|luecken|verlauf|mehr|anzeige)$/;
export const nurAnsicht = (hash: string) => ANSICHT.test(hash.split("?")[0]!);

/** 0: seit dem Öffnen nichts getan. */
let bedient = 0;
if (typeof window !== "undefined") {
  const merke = (e: Event) => {
    // Beim Öffnen bewegt sich die Maus fast immer; das allein hält nichts auf.
    if (e.type !== "pointermove" || bedient) bedient = Date.now();
  };
  for (const art of ["pointerdown", "pointerup", "pointermove", "keydown", "wheel", "touchmove", "input"]) {
    window.addEventListener(art, merke, { capture: true, passive: true });
  }
}

function inRuhe(): boolean {
  if (Date.now() - bedient < UNBEDIENT || !navigator.onLine || !nurAnsicht(window.location.hash)) return false;
  if (document.fullscreenElement || document.querySelector("[role=dialog], [role=alertdialog]")) return false;
  if (window.speechSynthesis?.speaking || [...document.querySelectorAll("audio, video")].some((m) => !(m as HTMLMediaElement).paused)) return false;
  // Angefangenes, auch in einem Suchfeld.
  return ![...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("textarea, input:not([type=checkbox], [type=radio], [type=range], [type=file])")].some((f) => f.value);
}

const wiederErlaubt = () => Date.now() - Number(sessionStorage.getItem(VERSUCH) ?? 0) >= NOCHMAL;

/** Ruft `lade`, sobald niemand etwas tut, `gesichert` stimmt und die neue Fassung wirklich zu haben ist. */
export function wennUngestoert(gesichert: () => boolean, lade: () => void): () => void {
  let laeuft = false;
  let vorbei = false;
  const darf = () => !vorbei && inRuhe() && gesichert();
  const versuche = async () => {
    if (laeuft || !darf() || !wiederErlaubt()) return;
    laeuft = true;
    try {
      // Der Fund kann Stunden her sein; ohne Netz käme beim Neuladen nur eine Fehlerseite.
      if ((await andereImNetz()) && darf()) {
        sessionStorage.setItem(VERSUCH, String(Date.now()));
        lade();
      }
    } catch {
      // Beim nächsten Mal wieder.
    } finally {
      laeuft = false;
    }
  };
  void versuche();
  const takt = setInterval(() => void versuche(), 10_000);
  return () => {
    vorbei = true;
    clearInterval(takt);
  };
}

const GESTOLPERT = "fassung-gestolpert";
/** Länger schaut niemand gern auf „Einen Moment“; danach steht die Fehlerseite mit ihren Knöpfen da. */
const GEDULD = 5000;

/**
 * Nach einem Absturz: Fehlt ein Teil der App nur, weil inzwischen eine neue Fassung online ging, hilft Neuladen. Je neuer
 * Fassung nur einmal, sonst liefe es im Kreis, wenn der Fehler bleibt oder die alte Fassung vom Gerät kommt. Ohne Internet
 * nie, denn dann käme vielleicht gar nichts mehr. Sagt, ob neu geladen wird.
 */
export async function ladeNeueFassung(lade: () => void): Promise<boolean> {
  try {
    const dort = await andereImNetz(GEDULD);
    if (!dort || sessionStorage.getItem(GESTOLPERT) === dort) return false;
    sessionStorage.setItem(GESTOLPERT, dort);
    // Gilt auch als Versuch von `wennUngestoert`; kommt wieder die alte Fassung, lüde sonst gleich der nächste.
    sessionStorage.setItem(VERSUCH, String(Date.now()));
  } catch {
    return false;
  }
  lade();
  return true;
}

/** Beim letzten Mal lief hier noch eine andere Fassung, gleich auf welchem Weg die neue kam. */
let gewechselt = false;
try {
  if (hier) {
    const vorher = localStorage.getItem("fassung");
    gewechselt = !!vorher && vorher !== hier;
    localStorage.setItem("fassung", hier);
  }
} catch {
  // Ohne Speicher entfällt nur die Meldung.
}
export const wurdeAktualisiert = () => gewechselt;
export const meldungGesehen = () => void (gewechselt = false);
