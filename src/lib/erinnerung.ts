/** Wann auf diesem Gerät zuletzt „Alles herunterladen“ lief. Gilt nur für das Gerät, daher nicht im Stammbaum. */
const SCHLUESSEL = "geraetesicherung";
const TAG = 86_400_000;
export const ALLE_TAGE = 30;
const SPAETER = 7;

export interface Erinnerung {
  /** Ab hier zählt es, solange noch nie gesichert wurde. */
  seit: string;
  zuletzt?: string;
  /** Bis dahin nicht erinnern. */
  ruhe?: string;
  aus?: true;
}

export function liesErinnerung(jetzt = new Date()): Erinnerung {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    if (roh) return JSON.parse(roh) as Erinnerung;
  } catch {
    // Ohne diesen Speicher gibt es eben keine Erinnerung.
  }
  const neu = { seit: jetzt.toISOString() };
  merkeErinnerung(neu);
  return neu;
}

export function merkeErinnerung(neu: Erinnerung) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(neu));
  } catch {
    // Siehe oben.
  }
}

/** Tage seit der letzten Sicherung, wenn es Zeit für eine neue ist. */
export function faellig({ seit, zuletzt, ruhe, aus }: Erinnerung, jetzt = new Date()): number | undefined {
  if (aus || (ruhe && new Date(ruhe) > jetzt)) return undefined;
  const tage = Math.floor((jetzt.getTime() - Date.parse(zuletzt ?? seit)) / TAG);
  return tage >= ALLE_TAGE ? tage : undefined;
}

export const spaeter = (e: Erinnerung, jetzt = new Date()): Erinnerung => ({ ...e, ruhe: new Date(jetzt.getTime() + SPAETER * TAG).toISOString() });
