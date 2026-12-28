import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useBlocker, useNavigate } from "react-router";
import { Verwerfen } from "@/components/Verwerfen";

/** `tu` speichert, ohne selbst weiterzuführen, und sagt, ob es geklappt hat. `wort` heißt wie der Knopf auf der Seite. */
export interface Speicherweg {
  wort: string;
  tu: () => boolean | Promise<boolean>;
}

/**
 * Fragt nach, bevor jemand eine Seite mit Angefangenem verlässt. `erlaube` direkt vor dem Weiterführen nach dem Speichern
 * aufrufen. `speichern` nur mitgeben, wenn es gerade geht; klappt es nicht, bleibt die Seite offen und nennt den Grund.
 */
export function useVerlassensfrage(geaendert: boolean, text?: string, speichern?: Speicherweg): { frage: ReactNode; erlaube: () => void } {
  // Als Ref, weil nach dem Speichern weggeführt wird, bevor der neue Zustand gezeichnet ist.
  const darfWeg = useRef(false);
  const speichert = useRef(false);
  const navigiere = useNavigate();
  const sperre = useBlocker(({ currentLocation, nextLocation }) => geaendert && !darfWeg.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!geaendert) return;
    const warne = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warne);
    return () => window.removeEventListener("beforeunload", warne);
  }, [geaendert]);
  const erlaube = useCallback(() => void (darfWeg.current = true), []);
  const sichere = async ({ tu }: Speicherweg) => {
    // Bei langsamer Verbindung bleibt die Frage kurz stehen; ein zweiter Klick darf nicht zweimal speichern.
    if (speichert.current) return;
    speichert.current = true;
    const geklappt = await tu();
    speichert.current = false;
    if (!geklappt) return sperre.reset?.();
    try {
      sperre.proceed?.();
    } catch {
      // Was gespeichert ist, kann den Teil der Seite schon ersetzt haben; dann gibt es diese Sperre nicht mehr.
      if (sperre.location) void navigiere(sperre.location);
    }
  };
  return {
    erlaube,
    frage: (
      <Verwerfen
        offen={sperre.state === "blocked"}
        text={text}
        onBleiben={() => sperre.reset?.()}
        onVerwerfen={() => sperre.proceed?.()}
        speichern={speichern && { wort: speichern.wort, tu: () => void sichere(speichern) }}
      />
    ),
  };
}
