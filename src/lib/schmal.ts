import { useSyncExternalStore } from "react";

const SCHMAL = "(max-width: 1023px)";

/** Handy und kleines Tablet; dieselbe Grenze wie `lg` in den Stilen. */
export function useSchmal(): boolean {
  return useSyncExternalStore(
    (ruf) => {
      const abfrage = window.matchMedia(SCHMAL);
      abfrage.addEventListener("change", ruf);
      return () => abfrage.removeEventListener("change", ruf);
    },
    () => window.matchMedia(SCHMAL).matches,
  );
}
