import { BEDIENBAR, benenne, benenneBereich, benenneFlaeche, benenneStelle, FELD, FENSTER, ortVon } from "@/lib/benennen";
import { merke } from "@/lib/nutzung";
import { bekannt } from "@/model/nutzung";

/**
 * Schreibt mit, wo jemand klickt, sucht, zögert und hängen bleibt. Gelesen wird aus der Seite nur, was `benenne` aus
 * festen Listen kennt, von Feldern nur, ob und wie oft etwas eingegeben wurde, nie was.
 */
const MAUSTAKT = 500;
/** Kleinere Bewegungen sind Zittern. */
const MINDESTWEG = 10;
const NICHTS_GETAN = 5000;
const NACH_DEM_ROLLEN = 400;
/** Bis Einblendungen fertig sind. */
const NACH_DEM_ZEIGEN = 800;
const HAENGT = 300;
const HOECHSTENS_NAMEN = 60;
/** Buchstaben fehlen hier mit Absicht: Sie könnten Eingetipptes sein. */
const TASTEN = /^(Escape|Enter|Tab|Page(Up|Down)|Home|End|F\d+)$/;
const KUERZEL = "acfknpsvxyz+-0";

const prozent = (a: number, b: number) => (b > 0 ? Math.min(100, Math.max(0, Math.round((a / b) * 100))) : 0);
const fenstermass = () => ({ x: window.innerWidth, y: window.innerHeight, n: Math.round(window.devicePixelRatio * 100) });

let aufnahme: (() => void) | undefined;
/** Eine neue Seite ist offen: bald festhalten, was darauf zu sehen ist. */
export const neueSeite = () => aufnahme?.();

export function beobachte(): () => void {
  const ende = new AbortController();
  const hoere = <K extends keyof WindowEventMap>(art: K, ruf: (e: WindowEventMap[K]) => void) =>
    // Am Fenster statt am Dokument: Abgefangene Doppelklicks kämen dort nicht mehr an.
    window.addEventListener(art, ruf, { capture: true, passive: true, signal: ende.signal });

  merke("start", "App", fenstermass());
  const maus = beobachteMaus(hoere);
  const uhren = [setInterval(maus.takt, MAUSTAKT)];
  const feld = beobachteFelder(hoere);
  const pause = beobachtePausen(hoere, () => maus.worauf() ?? feld.offen());
  beobachteRollen(hoere);
  beobachteTippen(hoere);
  const sicht = beobachteSicht(hoere);
  aufnahme = sicht.bald;
  beobachteFenster(ende.signal, sicht);

  hoere("keydown", (e) => {
    // Strg und Alt zusammen ist AltGr und schreibt Zeichen wie „@“.
    const strg = (e.ctrlKey || e.metaKey) && !e.altKey;
    if (e.repeat) return;
    if (strg && KUERZEL.includes(e.key.toLowerCase())) merke("taste", `Strg+${e.key.toUpperCase()}`);
    else if (TASTEN.test(e.key)) merke("taste", e.key);
  });
  let groesse: ReturnType<typeof setTimeout> | undefined;
  hoere("resize", () => {
    clearTimeout(groesse);
    groesse = setTimeout(() => merke("groesse", "Fenster", fenstermass()), 1000);
  });
  const sichtbar = () => {
    const weg = document.visibilityState === "hidden";
    if (weg) pause.schliesse();
    merke(weg ? "weg" : "da", "App");
    if (!weg) pause.beginne();
  };
  // Vor dem Abschicken (src/components/Mitschrift.tsx), damit „verlässt die App“ noch mitgeht.
  window.addEventListener("visibilitychange", sichtbar, { capture: true, signal: ende.signal });

  // Nur die Art des Fehlers: Die Meldung selbst könnte Daten enthalten.
  const stoerung = (e: unknown) => merke("fehler", `Störung ${e instanceof Error && /^\w{1,30}$/.test(e.name) ? e.name : "unbekannt"}`);
  // Auch Bilder, die nicht laden, melden sich hier, etwa Kartenkacheln ohne Internet. Das ist keine Störung der App.
  hoere("error", (e) => void (e instanceof ErrorEvent && stoerung(e.error)));
  hoere("unhandledrejection", (e) => stoerung(e.reason));
  let haenger: PerformanceObserver | undefined;
  if (typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes.includes("longtask")) {
    haenger = new PerformanceObserver((liste) => {
      for (const { duration } of liste.getEntries()) if (duration >= HAENGT) merke("haengt", "App", { d: Math.round(duration) });
    });
    haenger.observe({ entryTypes: ["longtask"] });
  }
  return () => {
    ende.abort();
    uhren.forEach(clearInterval);
    clearTimeout(groesse);
    sicht.beende();
    aufnahme = undefined;
    haenger?.disconnect();
  };
}

type Hoere = <K extends keyof WindowEventMap>(art: K, ruf: (e: WindowEventMap[K]) => void) => void;

function beobachteMaus(hoere: Hoere) {
  let jetzt: { x: number; y: number } | undefined;
  let gemerkt = { x: -99, y: -99 };
  hoere("pointermove", (e) => {
    // Ein Finger zeigt auf nichts, bevor er tippt.
    if (e.pointerType !== "touch") jetzt = { x: Math.round(e.clientX), y: Math.round(e.clientY) };
  });
  const darunter = () => (jetzt && document.elementFromPoint(jetzt.x, jetzt.y)) ?? undefined;
  return {
    takt: () => {
      if (!jetzt || Math.hypot(jetzt.x - gemerkt.x, jetzt.y - gemerkt.y) < MINDESTWEG) return;
      gemerkt = jetzt;
      const ziel = darunter();
      if (ziel) merke("maus", benenneStelle(ziel), jetzt);
    },
    worauf: () => {
      const ziel = darunter();
      return ziel && `Maus auf ${benenneStelle(ziel)}`;
    },
  };
}

function beobachtePausen(hoere: Hoere, worauf: () => string | undefined) {
  let letzte = Date.now();
  let wo: string | undefined;
  let merker: ReturnType<typeof setTimeout> | undefined;
  const schliesse = () => {
    clearTimeout(merker);
    const d = Date.now() - letzte;
    // Gemerkt wird, wo die Maus stand, bevor es weiterging.
    if (d >= NICHTS_GETAN) merke("pause", wo ?? "nichts Bestimmtes", { d });
    letzte = Date.now();
    wo = undefined;
  };
  const regt = () => {
    schliesse();
    merker = setTimeout(() => (wo = worauf()), NICHTS_GETAN - 500);
  };
  for (const art of ["pointermove", "pointerdown", "keydown", "wheel", "touchmove"] as const) hoere(art, regt);
  return { schliesse, beginne: () => void (letzte = Date.now()) };
}

function beobachteFelder(hoere: Hoere) {
  let offen: { teil: HTMLInputElement; name: string; o?: string; seit: number; vorher: string; n: number; k: number } | undefined;
  const schliesse = () => {
    if (!offen) return;
    const { teil, name, o, seit, vorher, n, k } = offen;
    offen = undefined;
    // Der Inhalt wird nur verglichen und nirgends hingeschrieben.
    const s = teil.value === vorher ? (vorher ? "unverändert" : "leer") : !teil.value ? "geleert" : vorher ? "geändert" : "ausgefüllt";
    // Bei Codes verriete die Anzahl, wie lang sie sind.
    merke("feld", name, { s, d: Date.now() - seit, ...(teil.type !== "password" && n && { n, ...(k && { k }) }), ...(o && { o }) });
  };
  hoere("focusin", (e) => {
    schliesse();
    if (!(e.target instanceof HTMLElement) || !e.target.matches(FELD)) return;
    const teil = e.target as HTMLInputElement;
    offen = { teil, name: benenne(teil), o: ortVon(teil), seit: Date.now(), vorher: teil.value, n: 0, k: 0 };
  });
  hoere("focusout", schliesse);
  hoere("input", (e) => {
    if (!offen || e.target !== offen.teil) return;
    offen.n++;
    if (e instanceof InputEvent && e.inputType.startsWith("delete")) offen.k++;
  });
  return { offen: () => offen && `Feld ${offen.name}` };
}

function beobachteRollen(hoere: Hoere) {
  const laufend = new Map<Element, { von: number; zuletzt: number; richtung: number; k: number; uhr: ReturnType<typeof setTimeout> }>();
  // Wo es zuletzt stand: Ein Ruck am Mausrad kommt als ein einziges Ereignis an, erst danach.
  const stellen = new WeakMap<Element, number>();
  hoere("scroll", (e) => {
    const teil = e.target instanceof Element ? e.target : document.scrollingElement;
    // Textfelder rollen beim Schreiben von selbst.
    if (!teil || teil.matches("input, textarea")) return;
    const stand = laufend.get(teil) ?? { von: stellen.get(teil) ?? 0, zuletzt: stellen.get(teil) ?? 0, richtung: 0, k: 0, uhr: 0 as unknown as ReturnType<typeof setTimeout> };
    clearTimeout(stand.uhr);
    const richtung = Math.sign(teil.scrollTop - stand.zuletzt);
    if (richtung && stand.richtung && richtung !== stand.richtung) stand.k++;
    if (richtung) stand.richtung = richtung;
    stand.zuletzt = teil.scrollTop;
    stellen.set(teil, teil.scrollTop);
    stand.uhr = setTimeout(() => {
      laufend.delete(teil);
      const ganz = teil.scrollHeight - teil.clientHeight;
      const [x, y] = [prozent(stand.von, ganz), prozent(teil.scrollTop, ganz)];
      if (x !== y || stand.k) merke("rollen", teil === document.scrollingElement ? "Seite" : (benenneBereich(teil) ?? "Bereich"), { x, y, ...(stand.k && { k: stand.k }) });
    }, NACH_DEM_ROLLEN);
    laufend.set(teil, stand);
  });
}

/** Zustand nach dem Klick; gelesen wird er davor. Menüs öffnen sich schon beim Drücken, deshalb zählt der Stand davor. */
function danach(teil: HTMLElement): string | undefined {
  const [auf, an] = [teil.getAttribute("aria-expanded"), teil.getAttribute("aria-pressed") ?? teil.getAttribute("aria-checked")];
  if (auf) return auf === "true" ? "zu" : "auf";
  if (an) return an === "true" ? "aus" : "an";
  // Häkchen im Browser sind beim Klick schon umgeschaltet.
  if (teil instanceof HTMLInputElement && /^(checkbox|radio)$/.test(teil.type)) return teil.checked ? "an" : "aus";
  return undefined;
}

function beobachteTippen(hoere: Hoere) {
  let letztes = { zeit: 0, x: 0, y: 0, mal: 0 };
  let gedrueckt: { teil: Element; s?: string } | undefined;
  hoere("pointerdown", (e) => {
    const teil = e.target instanceof Element && e.target.closest<HTMLElement>(BEDIENBAR);
    gedrueckt = teil && !teil.matches("input") ? { teil, s: danach(teil) } : undefined;
  });
  hoere("click", (e) => {
    const ziel = e.target instanceof Element ? e.target : undefined;
    if (!ziel) return;
    const stelle = { x: Math.round(e.clientX), y: Math.round(e.clientY) };
    const teil = ziel.closest<HTMLElement>(BEDIENBAR);
    if (teil) {
      // Ein Klick auf die Beschriftung kommt beim Feld noch einmal an; Textfelder meldet das Verlassen.
      if (teil.matches("label") || teil.matches(FELD)) return;
      const [n, s, o] = [e.detail, gedrueckt?.teil === teil ? gedrueckt.s : danach(teil), ortVon(teil)];
      return merke("knopf", benenne(teil), { ...stelle, ...(n > 1 ? { n } : s && { s }), ...(o && { o }) });
    }
    const name = benenneFlaeche(ziel);
    merke("tipp", name, stelle);
    const zeiger = getComputedStyle(ziel).cursor;
    // Verschiebbare Flächen vergrößern beim Doppeltippen; Doppelklick auf Text markiert ihn.
    if (zeiger === "pointer" || zeiger === "grab" || window.getSelection()?.toString()) return;
    const jetzt = Date.now();
    const nochmal = jetzt - letztes.zeit < 3000 && Math.hypot(e.clientX - letztes.x, e.clientY - letztes.y) < 40;
    letztes = { zeit: jetzt, x: e.clientX, y: e.clientY, mal: nochmal ? letztes.mal + 1 : 1 };
    if (letztes.mal === 2) merke("leer", name, stelle);
  });
  hoere("contextmenu", (e) => {
    if (e.target instanceof Element) merke("rechts", benenneStelle(e.target), { x: Math.round(e.clientX), y: Math.round(e.clientY) });
  });
}

/** Zählt Gleiches zusammen: „Person im Stammbaum ×23“. */
function zaehle(namen: string[]): string[] {
  const mal = new Map<string, number>();
  for (const name of namen) mal.set(name, (mal.get(name) ?? 0) + 1);
  return [...mal].slice(0, HOECHSTENS_NAMEN).map(([name, n]) => (n > 1 ? `${name} ×${n}` : name));
}

function beobachteSicht(hoere: Hoere) {
  let uhr: ReturnType<typeof setTimeout> | undefined;
  let zuletzt = "";
  const sieh = () => {
    if (document.visibilityState === "hidden") return;
    const fenster = [...document.querySelectorAll(FENSTER)].at(-1);
    const [l, u]: [string[], string[]] = [[], []];
    for (const teil of (fenster ?? document).querySelectorAll<HTMLElement>(BEDIENBAR)) {
      if (teil.matches("label")) continue;
      const { top, bottom, left, right, width } = teil.getBoundingClientRect();
      if (width < 2 || right <= 0 || left >= window.innerWidth || bottom <= 0) continue;
      (top < window.innerHeight ? l : u).push(benenne(teil));
    }
    const [im, unten] = [zaehle(l), zaehle(u)];
    // Jede Seite einmal, auch wenn sie aussieht wie die vorige. Die Adresse wird nur verglichen.
    const neu = JSON.stringify([location.hash, im, unten]);
    if (neu === zuletzt) return;
    zuletzt = neu;
    merke("sicht", fenster ? `Fenster ${benenneBereich(fenster) ?? "ohne Namen"}` : "Seite", { l: im, ...(unten.length && { u: unten }) });
  };
  const bald = () => {
    clearTimeout(uhr);
    uhr = setTimeout(sieh, NACH_DEM_ZEIGEN);
  };
  hoere("scroll", bald);
  // Auch Aufklappen und Reiter ändern, was zu sehen ist.
  hoere("click", bald);
  bald();
  return { bald, beende: () => clearTimeout(uhr) };
}

function beobachteFenster(signal: AbortSignal, sicht: { bald: () => void }) {
  const offen = new Map<Element, string>();
  const waechter = new MutationObserver((aenderungen) => {
    for (const { addedNodes, target } of aenderungen) for (const knoten of addedNodes) meldeFehler(knoten, target);
    for (const [fenster, name] of offen) {
      if (fenster.isConnected) continue;
      offen.delete(fenster);
      merke("fenster", name, { s: "zu" });
      sicht.bald();
    }
    for (const fenster of document.querySelectorAll(FENSTER)) {
      if (offen.has(fenster)) continue;
      const name = benenneBereich(fenster) ?? "ohne Namen";
      offen.set(fenster, name);
      merke("fenster", name, { s: "auf" });
      sicht.bald();
    }
  });
  waechter.observe(document.body, { childList: true, subtree: true });
  signal.addEventListener("abort", () => waechter.disconnect());
}

/** Was schon gemeldet ist: Ändert sich daneben etwas, ist das keine neue Meldung. */
const gemeldet = new WeakMap<Element, string>();

function meldeFehler(knoten: Node, ziel: Node) {
  const element = knoten instanceof Element ? knoten : ziel instanceof Element ? ziel : undefined;
  const meldung = element?.closest<HTMLElement>("[role=alert]") ?? element?.querySelector<HTMLElement>("[role=alert]");
  const text = meldung?.textContent?.trim();
  if (!meldung || !text || gemeldet.get(meldung) === text) return;
  gemeldet.set(meldung, text);
  merke("fehler", bekannt(text) ?? "Fehlermeldung angezeigt");
}
