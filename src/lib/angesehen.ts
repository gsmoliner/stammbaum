import { bestand, type Bestand } from "@/speicher/browser";

const schluessel = (welcher: Bestand) => `zuletzt-angesehen-${welcher}`;

/** Kennungen der zuletzt angesehenen Personen, neueste zuerst. Bleibt auf diesem Gerät, je Stammbaum getrennt. */
export function liesAngesehen(): string[] {
  try {
    const liste = JSON.parse(localStorage.getItem(schluessel(bestand)) ?? "[]") as unknown;
    return Array.isArray(liste) ? liste.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function schreibeAngesehen(ids: string[]) {
  try {
    localStorage.setItem(schluessel(bestand), JSON.stringify(ids));
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
}

export const vergissAngesehen = () => localStorage.removeItem(schluessel(bestand));
