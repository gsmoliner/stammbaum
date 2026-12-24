import { migriere } from "@/model/migration";
import type { Stammbaum } from "@/model/typen";

/**
 * Wo der Stammbaum liegt. Die App kennt nur diese Schnittstelle, damit sich der Speicherort
 * (Browser, Google Drive, später etwas anderes) tauschen lässt, ohne die Oberfläche zu ändern.
 */
export interface Ablage {
  /** `undefined`, wenn es noch keinen Stammbaum gibt. Wirft, wenn sich das nicht sicher feststellen lässt. */
  lade(): Promise<Geladen | undefined>;
  /**
   * Schreibt nur, wenn die Ablage noch auf dem Stand `version` ist (`undefined`: noch nichts vorhanden),
   * sonst `Konflikt`. Liefert die neue Version.
   */
  speichere(baum: Stammbaum, version: string | undefined): Promise<string>;
}

export interface Geladen {
  baum: Stammbaum;
  version: string;
}

/** Jemand anderes, ein anderes Gerät oder ein anderes Fenster hat inzwischen gespeichert. */
export class Konflikt extends Error {}

/** Die Anmeldung fehlt oder ist abgelaufen. Erneuern lässt sie sich nur durch einen Klick. */
export class Abgemeldet extends Error {}

/** Die bekannte Datei ist gelöscht oder nicht mehr freigegeben. Nie stillschweigend eine neue anlegen. */
export class Unerreichbar extends Error {}

/** Die Daten stammen aus einer neueren Fassung der App oder sind beschädigt. */
export class Unlesbar extends Error {}

export function pruefeStammbaum(daten: unknown): Stammbaum {
  const baum = daten as (Partial<Omit<Stammbaum, "schemaVersion">> & { schemaVersion?: number }) | null;
  if (!baum || ![1, 2].includes(baum.schemaVersion!) || !baum.meta || !baum.personen || !baum.familien) {
    throw new Unlesbar("Unbekannter Aufbau der gespeicherten Daten");
  }
  return baum.schemaVersion === 1 ? migriere(baum as Parameters<typeof migriere>[0]) : (baum as Stammbaum);
}
