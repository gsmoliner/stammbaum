import { partnerIds } from "@/model/abfragen";
import type { Stammbaum } from "@/model/typen";
import { gleicheAn } from "@/model/zusammenfuehren";

/**
 * Der Stammbaum ohne die Personen, die Gäste nicht sehen sollen. Auch kein Hinweis auf sie bleibt: kein Verweis, kein
 * Foto oder Dokument, das zu ihnen gehört, und keine Hochzeit mit ihnen.
 */
export function ohneVerborgene(baum: Stammbaum): Stammbaum {
  const verborgene = Object.values(baum.personen).filter((p) => p.verborgen);
  if (!verborgene.length) return baum;
  const weg = new Set(verborgene.map((p) => p.id));
  const ihre = new Set(verborgene.flatMap((p) => [...p.medienIds, ...(p.dokumentIds ?? [])]));
  const medien = Object.fromEntries(Object.entries(baum.medien).filter(([id]) => !ihre.has(id)));
  const { personen, familien } = gleicheAn(
    Object.fromEntries(Object.entries(baum.personen).filter(([id]) => !weg.has(id))),
    Object.fromEntries(
      Object.entries(baum.familien).map(([id, f]) => [id, partnerIds(f).some((p) => weg.has(p)) ? { ...f, ereignisse: [], notiz: undefined } : f]),
    ),
    medien,
  );
  const meta = { ...baum.meta };
  if (meta.stammpersonId && weg.has(meta.stammpersonId)) delete meta.stammpersonId;
  return { ...baum, meta, personen, familien, medien };
}

/** Für Dateien, die man anderen gibt. */
export const ohneVertrauliches = (baum: Stammbaum): Stammbaum => ({
  ...baum,
  personen: Object.fromEntries(Object.entries(baum.personen).map(([id, p]) => [id, { ...p, vertraulich: undefined, vermoegen: undefined }])),
});
