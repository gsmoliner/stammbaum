import { useMemo } from "react";
import type { Vertrauter } from "@/drive/ergaenzungen";
import { laufe, zusammengefasst } from "@/model/mitbau";
import type { Stammbaum } from "@/model/typen";
import { useStand } from "@/stand/kontext";

const KEINE: Vertrauter[] = [];

/** Je Mitbau-Link, was noch durchzusehen ist, in einem Satz. Wer nichts Neues geschickt hat, fehlt. */
export function useVertraute(): { id: string; name: string; kurz: string }[] {
  const { baum: gezeigt, mitbauen, gast, drive } = useStand();
  const baum = mitbauen?.echt ?? gezeigt;
  const vertraute = gast ? KEINE : (drive?.ergaenzungen.vertraute ?? KEINE);
  return useMemo(() => fasseZusammen(baum, vertraute), [baum, vertraute]);
}

const fasseZusammen = (baum: Stammbaum, vertraute: Vertrauter[]) =>
  vertraute.flatMap(({ id, name, gleich, sendungen }) => {
    const { punkte, verwaist } = laufe(baum, sendungen, { gleich });
    return punkte.length + verwaist.length ? [{ id, name, kurz: zusammengefasst(punkte, verwaist.length) }] : [];
  });
