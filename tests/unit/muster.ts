import muster from "../fixtures/familie-muster.json";
import type { Stammbaum } from "@/model/typen";

export const baum = muster as unknown as Stammbaum;
export const urheber = { von: "test@example.org", zeit: "2026-12-23T12:00:00.000Z" };

/** Prüft, dass jede Verknüpfung in beide Richtungen stimmt. */
export function verknuepfungsfehler({ personen, familien }: Stammbaum): string[] {
  const fehler: string[] = [];
  for (const p of Object.values(personen)) {
    if (p.elternFamilieId && !familien[p.elternFamilieId]?.kinderIds.includes(p.id)) fehler.push(`${p.id}: Eltern`);
    for (const f of p.familienIds) {
      if (familien[f]?.partner1Id !== p.id && familien[f]?.partner2Id !== p.id) fehler.push(`${p.id}: Partner`);
    }
  }
  for (const f of Object.values(familien)) {
    for (const k of f.kinderIds) if (personen[k]?.elternFamilieId !== f.id) fehler.push(`${f.id}: Kind ${k}`);
    for (const p of [f.partner1Id, f.partner2Id]) {
      if (p && !personen[p]?.familienIds.includes(f.id)) fehler.push(`${f.id}: Partner ${p}`);
    }
  }
  return fehler;
}
