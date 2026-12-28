import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useBlocker } from "react-router";
import { Verwerfen } from "@/components/Verwerfen";

/** Fragt nach, bevor jemand eine Seite mit Angefangenem verlässt. `erlaube` direkt vor dem Weiterführen nach dem Speichern aufrufen. */
export function useVerlassensfrage(geaendert: boolean, text?: string): { frage: ReactNode; erlaube: () => void } {
  // Als Ref, weil nach dem Speichern weggeführt wird, bevor der neue Zustand gezeichnet ist.
  const darfWeg = useRef(false);
  const sperre = useBlocker(({ currentLocation, nextLocation }) => geaendert && !darfWeg.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!geaendert) return;
    const warne = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warne);
    return () => window.removeEventListener("beforeunload", warne);
  }, [geaendert]);
  const erlaube = useCallback(() => void (darfWeg.current = true), []);
  return {
    erlaube,
    frage: <Verwerfen offen={sperre.state === "blocked"} text={text} onBleiben={() => sperre.reset?.()} onVerwerfen={() => sperre.proceed?.()} />,
  };
}
