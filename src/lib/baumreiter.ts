/** Was der Reiter „Baum“ am Handy öffnet: die zuletzt gezeigte Ansicht. Gilt je Gerät. */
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
