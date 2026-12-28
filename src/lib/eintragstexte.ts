import { useEffect, useMemo, useState, type RefObject } from "react";
import { useInSicht } from "@/lib/insicht";
import { eintraegeVon, type Fund } from "@/model/funde";
import { useStand, type DriveZugang } from "@/stand/kontext";

/** Je Schlüssel der Text in heutigem Deutsch; `undefined`, wenn der Eintrag nicht mehr in Drive liegt. */
export type Eintragstexte = Record<string, string | undefined>;

type HoleEintrag = DriveZugang["funde"]["eintrag"];

/** So viele Dateien zugleich; mehr weist Google Drive bei langen Listen ab. */
const ZUGLEICH = 4;

/** Scheitert ganz, wenn Drive bei einem davon nicht erreichbar ist: Halb übernommen wäre nicht zu erkennen. */
export async function holeTexte(hole: HoleEintrag, schluessel: readonly string[], onFortschritt?: (fertig: number) => void): Promise<Eintragstexte> {
  const texte: Eintragstexte = {};
  const offen = [...schluessel];
  let fertig = 0;
  const arbeite = async () => {
    for (let s = offen.shift(); s; s = offen.shift()) {
      texte[s] = (await hole(s))?.lesung.text;
      onFortschritt?.(++fertig);
    }
  };
  await Promise.all(Array.from({ length: ZUGLEICH }, arbeite));
  return texte;
}

/** Texte zu einem Fund, geladen, sobald `stelle` in Sicht kommt. `hole` holt sie sofort und meldet Fehler. */
export function useEintragstexte(fund: Fund, stelle: RefObject<Element | null>) {
  const { drive } = useStand();
  // `drive` ist bei jeder Änderung am Stammbaum ein neues Objekt; geladen wird trotzdem nur einmal.
  const [zugang] = useState(drive?.funde);
  const inSicht = useInSicht(stelle);
  const schluessel = useMemo(() => (zugang ? eintraegeVon(fund) : []), [zugang, fund]);
  const [texte, setzeTexte] = useState<Eintragstexte>();
  const [gescheitert, setzeGescheitert] = useState(false);
  const hole = async () => {
    const da = texte ?? (schluessel.length ? await holeTexte(zugang!.eintrag, schluessel) : {});
    setzeTexte(da);
    setzeGescheitert(false);
    return da;
  };
  useEffect(() => {
    if (!inSicht || !schluessel.length) return;
    let vorbei = false;
    holeTexte(zugang!.eintrag, schluessel).then((da) => !vorbei && setzeTexte(da), () => !vorbei && setzeGescheitert(true));
    return () => void (vorbei = true);
  }, [inSicht, zugang, schluessel]);
  const lage: "keine" | "laedt" | "fehler" | "fehlt" | "da" =
    !schluessel.length ? "keine" : !texte ? (gescheitert ? "fehler" : "laedt") : schluessel.some((s) => !texte[s]) ? "fehlt" : "da";
  return { texte, lage, hole };
}
