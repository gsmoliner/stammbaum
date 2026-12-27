import { useSyncExternalStore } from "react";

// „screen“: Beim Drucken ist die Seite schmal, dort soll trotzdem der große Baum bleiben.
const SCHMAL = "screen and (max-width: 1023px)";
const FLACH = "screen and (width >= 1024px) and (height < 768px)";

function useAbfrage(text: string): boolean {
  return useSyncExternalStore(
    (ruf) => {
      const abfrage = window.matchMedia(text);
      abfrage.addEventListener("change", ruf);
      return () => abfrage.removeEventListener("change", ruf);
    },
    () => window.matchMedia(text).matches,
  );
}

/** Handy und kleines Tablet; dieselbe Grenze wie `lg` in den Stilen. */
export const useSchmal = () => useAbfrage(SCHMAL);

/** Breites, aber niedriges Fenster, etwa am kleinen Laptop; dieselbe Grenze wie `flach` in index.css. */
export const useFlach = () => useAbfrage(FLACH);
