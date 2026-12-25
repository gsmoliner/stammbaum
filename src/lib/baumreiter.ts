/** Was „Baum“ und „Stammbaum“ im Menü öffnen: eine Person („familie“) oder alle, je nachdem, was zuletzt offen war. Gilt je Gerät. */
export type Baumreiter = "familie" | "ganz";
const SCHLUESSEL = "baumreiter";
let jetzt: Baumreiter = lies();

function lies(): Baumreiter {
  try {
    return localStorage.getItem(SCHLUESSEL) === "ganz" ? "ganz" : "familie";
  } catch {
    return "familie";
  }
}

export const letzterBaumreiter = () => jetzt;

export function merkeBaumreiter(reiter: Baumreiter) {
  jetzt = reiter;
  try {
    localStorage.setItem(SCHLUESSEL, reiter);
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
}
