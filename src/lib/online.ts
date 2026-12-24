import { useSyncExternalStore } from "react";

const beobachte = (ruf: () => void) => {
  window.addEventListener("online", ruf);
  window.addEventListener("offline", ruf);
  return () => {
    window.removeEventListener("online", ruf);
    window.removeEventListener("offline", ruf);
  };
};

/** Falsch heißt sicher ohne Netz; wahr heißt nur, dass der Browser eine Verbindung sieht. */
export const useOnline = () => useSyncExternalStore(beobachte, () => navigator.onLine);
