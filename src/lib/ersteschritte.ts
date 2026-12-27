import { useSyncExternalStore } from "react";
import type { Stammbaum } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/**
 * Hilfe für den Anfang: die Liste „Erste Schritte“ und die kurzen Hinweise. Merkt sich jedes Gerät und nur für den
 * Stammbaum, der hier begonnen wurde; bestehende Stammbäume sehen nichts davon, außer jemand holt es in den „Einstellungen“.
 */
export interface Anfangshilfe {
  /** Entstehungszeit des Stammbaums, zu dem die Hilfe gehört. */
  stammbaum: string;
  /** Wer hier angefangen hat und mit „du“ gemeint ist. */
  ichId?: string;
  /** Von Hand abgehakt oder an anderer Stelle erledigt. */
  abgehakt: string[];
  ausgeblendet?: true;
  /** Hinweise, die schon weggeklickt sind. */
  gesehen: Hinweisort[];
}
export type Hinweisort = "baum" | "person";

const SCHLUESSEL = "erste-schritte";
const zuhoerer = new Set<() => void>();
let stand = lies();

function lies(): Anfangshilfe | undefined {
  try {
    return (JSON.parse(localStorage.getItem(SCHLUESSEL) ?? "null") as Anfangshilfe | null) ?? undefined;
  } catch {
    return undefined;
  }
}

function setze(neu: Anfangshilfe | undefined) {
  stand = neu;
  try {
    if (neu) localStorage.setItem(SCHLUESSEL, JSON.stringify(neu));
    else localStorage.removeItem(SCHLUESSEL);
  } catch {
    // Dann gilt es eben nur, bis das Fenster schließt.
  }
  zuhoerer.forEach((ruf) => ruf());
}

const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};

export function useAnfangshilfe({ meta }: Pick<Stammbaum, "meta">): Anfangshilfe | undefined {
  const hilfe = useSyncExternalStore(beobachte, () => stand);
  return hilfe?.stammbaum === meta.erstellt ? hilfe : undefined;
}

/** Ob auf dieser Seite noch kurze Hinweise ausstehen. */
export function useKurzhinweise(ort: Hinweisort): boolean {
  const { baum, gast, beispiel, drive } = useStand();
  const hilfe = useAnfangshilfe(baum);
  return !!hilfe && !gast && !beispiel && !drive?.geteiltVon && !hilfe.gesehen.includes(ort);
}

/** Bei einem neuen Stammbaum oder auf Wunsch noch einmal; wer „du“ ist, bleibt dabei bekannt. */
export function beginneAnfangshilfe({ meta }: Pick<Stammbaum, "meta">) {
  const ichId = stand?.stammbaum === meta.erstellt ? stand.ichId : undefined;
  setze({ stammbaum: meta.erstellt, ...(ichId && { ichId }), abgehakt: [], gesehen: [] });
}

const aendere = (wandle: (alt: Anfangshilfe) => Anfangshilfe) => stand && setze(wandle(stand));

export const merkeIch = (ichId: string) => aendere((alt) => ({ ...alt, ichId }));
export const blendeAus = () => aendere((alt) => ({ ...alt, ausgeblendet: true }));
export const hakeAb = (id: string, an = true) =>
  aendere((alt) => ({ ...alt, abgehakt: an ? [...new Set([...alt.abgehakt, id])] : alt.abgehakt.filter((a) => a !== id) }));
export const hinweiseGesehen = (ort: Hinweisort) => aendere((alt) => ({ ...alt, gesehen: [...new Set([...alt.gesehen, ort])] }));
export const vergissAnfangshilfe = () => setze(undefined);
