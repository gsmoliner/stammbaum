import type { Hinweis } from "@/gedcom/import";
import { ausText, zuText } from "@/lib/umschlag";

/**
 * Umzug von GitHub Pages zur eigenen Adresse. Was dieser Browser gespeichert hat, bleibt an der alten Adresse liegen;
 * weitergeleitet wird daher erst, wenn alles in Google Drive ist.
 */
const ALT = "gsmoliner.github.io";
const NEU = "https://alois-ahnenbuch.pages.dev/";
const MERKER = "umgezogen";

/** Mit `?hier` bleibt die alte Adresse benutzbar, falls die neue einmal ausfällt. */
export const zieheUm = () => window.location.hostname === ALT && !new URLSearchParams(window.location.search).has("hier");

export const neueAdresse = (hash: string) => NEU + hash;

/**
 * Hash für die neue Adresse. Die Prüfliste gibt es nur in diesem Browser, sie zieht einmal mit. Der Teil nach # geht
 * an keinen Server.
 */
export function hashMitPruefliste(liste: Hinweis[], hash: string): string {
  if (!liste.length || localStorage.getItem(MERKER)) return hash;
  localStorage.setItem(MERKER, "1");
  return `#/umzug/${zuText(new TextEncoder().encode(JSON.stringify(liste)))}`;
}

/** Nur was wie eine Prüfliste aussieht; die Adresse könnte jemand verändert haben. */
export function liesPruefliste(text: string): Hinweis[] {
  try {
    const liste = JSON.parse(new TextDecoder().decode(ausText(text))) as unknown;
    if (!Array.isArray(liste)) return [];
    return (liste as Partial<Hinweis>[]).flatMap((h) =>
      typeof h?.gruppe === "string" && typeof h.text === "string"
        ? [{ gruppe: h.gruppe, text: h.text, ...(typeof h.personId === "string" && { personId: h.personId }) }]
        : [],
    );
  } catch {
    return [];
  }
}
