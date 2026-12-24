/**
 * Ortssuche bei OpenStreetMap. Regeln: https://operations.osmfoundation.org/policies/nominatim/
 * Höchstens eine Anfrage je Sekunde, nur auf Klick, Ergebnisse speichern. Gesendet wird nur der Ortsname.
 */
const ADRESSE = "https://nominatim.openstreetmap.org/search";
const ABSTAND = 1100;

export interface Fund {
  lat: number;
  lon: number;
  /** So heißt der gefundene Ort bei OpenStreetMap. */
  anzeige: string;
}

let naechste = 0;

async function frage(text: string, nahe: Fund | undefined, abbruch: AbortSignal, hoechstens: number): Promise<Fund[]> {
  const warte = naechste - Date.now();
  if (warte > 0) await new Promise((ja) => setTimeout(ja, warte));
  abbruch.throwIfAborted();
  naechste = Date.now() + ABSTAND;
  const werte = new URLSearchParams({ q: text, format: "jsonv2", limit: String(hoechstens), "accept-language": "de" });
  // Bevorzugt, aber nicht ausschließlich, die Gegend der übrigen Orte: „Berg“ gibt es hundertfach.
  if (nahe) werte.set("viewbox", [nahe.lon - 1.5, nahe.lat + 1, nahe.lon + 1.5, nahe.lat - 1].join(","));
  const antwort = await fetch(`${ADRESSE}?${werte}`, { signal: abbruch });
  if (!antwort.ok) throw new Error(`Ortssuche antwortet mit ${antwort.status}`);
  const treffer = (await antwort.json()) as { lat: string; lon: string; display_name: string }[];
  return treffer.map((t) => ({ lat: Number(t.lat), lon: Number(t.lon), anzeige: t.display_name }));
}

/** Sucht den Ort; bei „Dorf - Gemeinde, Land“ ohne Treffer noch einmal nur das Dorf. */
export async function sucheOrt(text: string, nahe: Fund | undefined, abbruch: AbortSignal): Promise<Fund | undefined> {
  const [fund] = await frage(text, nahe, abbruch, 1);
  if (fund || !text.includes(" - ")) return fund;
  return (await frage(text.replace(/ - [^,]*/, ""), nahe, abbruch, 1))[0];
}

/** Mehrere Treffer zur Auswahl. */
export const sucheOrte = (text: string, nahe: Fund | undefined, abbruch: AbortSignal) => frage(text, nahe, abbruch, 6);

/** Mitte der bisherigen Funde, unempfindlich gegen einzelne weit entfernte. */
export function gegend(funde: Fund[]): Fund | undefined {
  if (funde.length < 3) return undefined;
  const mitte = (werte: number[]) => werte.sort((a, b) => a - b)[Math.floor(werte.length / 2)]!;
  return { lat: mitte(funde.map((f) => f.lat)), lon: mitte(funde.map((f) => f.lon)), anzeige: "" };
}
