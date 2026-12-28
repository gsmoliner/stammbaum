import { useSyncExternalStore } from "react";

const SCHLUESSEL = "kinder-zu";

function lies(): ReadonlySet<string> {
  try {
    const wert: unknown = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? "[]");
    return new Set(Array.isArray(wert) ? wert.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

let zu = lies();
const zuhoerer = new Set<() => void>();
const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};

/** Ob die Kinder dieser Familie zu sehen sind. Zu Beginn ja; was zugeklappt ist, merkt sich das Gerät für alle Ansichten. */
export function useKinderOffen(familieId: string): [offen: boolean, schalte: () => void] {
  const offen = useSyncExternalStore(beobachte, () => !zu.has(familieId));
  const schalte = () => {
    const neu = new Set(zu);
    if (!neu.delete(familieId)) neu.add(familieId);
    zu = neu;
    try {
      localStorage.setItem(SCHLUESSEL, JSON.stringify([...neu]));
    } catch {
      // Dann gilt es eben nur, bis das Fenster schließt.
    }
    zuhoerer.forEach((ruf) => ruf());
  };
  return [offen, schalte];
}
