import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";
import { merke, schalteMitschrift, sende, waehleStammbaum } from "@/lib/nutzung";
import { bekannt, seitenname } from "@/model/nutzung";
import { useStand } from "@/stand/kontext";

const TAKT = 3 * 60_000;
const BEDIENBAR = "button, a, input, select, textarea, label, summary, video, audio, [role=button], [role=option], [role=switch], [role=tab], .leaflet-container";

/** Beobachtet Seiten, Tippen und Fehler. Ob mitgeschrieben wird, entscheidet `merke` (src/lib/nutzung.ts). */
export function Mitschrift() {
  const { drive, beispiel, gast } = useStand();
  const { key, pathname } = useLocation();
  const art = useNavigationType();
  const eigener = !!drive?.email && !drive.geteiltVon && !beispiel && !gast;

  useEffect(() => {
    schalteMitschrift(eigener);
    return () => schalteMitschrift(false);
  }, [eigener]);

  const dateiId = drive?.dateiId;
  useEffect(() => {
    void waehleStammbaum(dateiId);
    return () => void waehleStammbaum(undefined);
  }, [dateiId]);

  const erste = useRef(true);
  const zuletzt = useRef("");
  useEffect(() => {
    // Der Wechsel zwischen den Abschnitten beim Bearbeiten ist keine neue Seite.
    if (pathname === zuletzt.current && pathname.endsWith("/bearbeiten")) return;
    zuletzt.current = pathname;
    merke("seite", seitenname(pathname), art === "POP" && !erste.current);
    erste.current = false;
    // Auch dieselbe Seite mit einer anderen Person ist ein Schritt.
  }, [key, pathname, art]);

  useEffect(() => {
    if (!drive) return;
    void sende();
    const takt = setInterval(() => void sende(), TAKT);
    const sicht = () => {
      const weg = document.visibilityState === "hidden";
      merke(weg ? "weg" : "da", "App");
      if (weg) void sende(true);
    };
    const tippe = beobachteTippen();
    const waechter = new MutationObserver((aenderungen) => {
      for (const { addedNodes, target } of aenderungen) {
        for (const knoten of addedNodes) meldeFehler(knoten, target);
      }
    });
    waechter.observe(document.body, { childList: true, subtree: true });
    // Nur die Art des Fehlers: Die Meldung selbst könnte Daten enthalten.
    const stoerung = (e: unknown) => merke("fehler", `Störung ${e instanceof Error && /^\w{1,30}$/.test(e.name) ? e.name : "unbekannt"}`);
    const fehler = (e: ErrorEvent) => stoerung(e.error);
    const abgelehnt = (e: PromiseRejectionEvent) => stoerung(e.reason);
    document.addEventListener("click", tippe, true);
    document.addEventListener("visibilitychange", sicht);
    window.addEventListener("error", fehler);
    window.addEventListener("unhandledrejection", abgelehnt);
    return () => {
      clearInterval(takt);
      waechter.disconnect();
      document.removeEventListener("click", tippe, true);
      document.removeEventListener("visibilitychange", sicht);
      window.removeEventListener("error", fehler);
      window.removeEventListener("unhandledrejection", abgelehnt);
    };
    // Nur, ob es Google Drive gibt; das Objekt selbst wechselt ständig.
  }, [!drive]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function meldeFehler(knoten: Node, ziel: Node) {
  const element = knoten instanceof Element ? knoten : ziel instanceof Element ? ziel : undefined;
  const meldung = element?.closest("[role=alert]") ?? element?.querySelector("[role=alert]");
  if (meldung?.textContent?.trim()) merke("fehler", "Fehlermeldung angezeigt");
}

function beobachteTippen() {
  let letztes = { zeit: 0, x: 0, y: 0, mal: 0 };
  return (e: MouseEvent) => {
    const ziel = e.target instanceof Element ? e.target : undefined;
    if (!ziel) return;
    const teil = ziel.closest<HTMLElement>(BEDIENBAR);
    if (teil) {
      const name = benenne(teil);
      if (name) merke("knopf", name);
      return;
    }
    const zeiger = getComputedStyle(ziel).cursor;
    // Verschiebbare Flächen vergrößern beim Doppeltippen; Doppelklick auf Text markiert ihn.
    if (zeiger === "pointer" || zeiger === "grab" || window.getSelection()?.toString()) return;
    const jetzt = Date.now();
    const nochmal = jetzt - letztes.zeit < 3000 && Math.hypot(e.clientX - letztes.x, e.clientY - letztes.y) < 40;
    letztes = { zeit: jetzt, x: e.clientX, y: e.clientY, mal: nochmal ? letztes.mal + 1 : 1 };
    if (letztes.mal === 2) merke("leer", ziel.closest("h1, h2, h3") ? "Überschrift" : ziel.closest("img") ? "Bild" : ziel.closest("svg") ? "Zeichnung" : "Text oder Fläche");
  };
}

/** Name aus festen Listen. Was nicht im Code steht, etwa ein Name im Stammbaum, bleibt ungenannt. */
function benenne(teil: HTMLElement): string | undefined {
  if (teil.dataset.person !== undefined) return "Person im Stammbaum";
  if (teil.matches("input, select, textarea, label, .leaflet-container")) return undefined;
  if (teil.matches("[role=option]")) return "Suchtreffer";
  // `data-knopf`: Neben der Beschriftung steht dort noch etwas aus dem Stammbaum.
  const fest = bekannt(teil.dataset.knopf ?? teil.getAttribute("aria-label") ?? "") ?? bekannt(teil.innerText);
  if (fest) return fest;
  const ziel = teil.getAttribute("href");
  if (ziel?.startsWith("#")) return `Link zu ${seitenname(ziel.slice(1).split("?")[0]!)}`;
  if (ziel) return "Link nach außen";
  // Das Symbol auf dem Knopf steht als Klasse im Code, etwa „lucide-trash2“.
  const symbol = [...(teil.querySelector("svg")?.classList ?? [])].find((k) => k.startsWith("lucide-"));
  return symbol ? `Knopf mit Symbol ${symbol.slice(7)}` : "anderer Knopf";
}
