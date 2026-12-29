/** Geöffneter Familien-Link eines Gasts. */
export interface Gastmerker {
  dateiId: string;
  /** Nur wenn der Gast „auf diesem Gerät merken“ gewählt hat, sonst bis das Fenster schließt. */
  passwort?: string;
  /** Wer der Gast im Stammbaum ist. */
  ich?: string;
}

const NAME = "gast";

function lies(speicher: Storage): Gastmerker | undefined {
  try {
    return (JSON.parse(speicher.getItem(NAME) ?? "null") as Gastmerker | null) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Link dieses Fensters. */
export const gastImFenster = () => lies(sessionStorage);
/** Zuletzt auf diesem Gerät geöffneter Link. */
export const gastAmGeraet = () => lies(localStorage);

export function merkeGast(gast: Gastmerker, dauerhaft: boolean) {
  sessionStorage.setItem(NAME, JSON.stringify(gast));
  if (dauerhaft) localStorage.setItem(NAME, JSON.stringify(gast));
  // Ohne Häkchen nur, welcher Link es war, damit ein Lesezeichen auf die Seite weiter funktioniert.
  else localStorage.setItem(NAME, JSON.stringify({ dateiId: gast.dateiId, ich: gast.ich }));
}

export function merkeIch(ich: string | undefined) {
  for (const speicher of [sessionStorage, localStorage]) {
    const gast = lies(speicher);
    if (gast) speicher.setItem(NAME, JSON.stringify({ ...gast, ich }));
  }
}

export function vergissGast() {
  sessionStorage.removeItem(NAME);
  localStorage.removeItem(NAME);
}
