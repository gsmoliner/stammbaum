import { elternVon } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";

export interface Segment {
  schluessel: string;
  person?: Person;
  /** 0 ist die Person selbst, 1 sind die Eltern. */
  generation: number;
  /** Platz in der Generation von links; der Vater steht immer links. */
  platz: number;
}

/** Vorfahren als Halbkreis. Unbekannte bleiben als leere Felder stehen, aber nur, wenn jemand dahinter bekannt sein könnte. */
export function berechneFaecher(baum: Stammbaum, start: Person, generationen: number): Segment[] {
  const segmente: Segment[] = [{ schluessel: "0-0", person: start, generation: 0, platz: 0 }];
  for (const s of segmente) {
    if (s.generation === generationen || !s.person) continue;
    const eltern = elternVon(baum, s.person);
    // Ohne bekanntes Geschlecht kommt es auf die Reihenfolge an.
    const mutter = eltern.find((e) => e.geschlecht === "w") ?? eltern[1];
    const vater = eltern.find((e) => e !== mutter);
    for (const [i, person] of [vater, mutter].entries()) {
      const platz = s.platz * 2 + i;
      segmente.push({ schluessel: `${s.generation + 1}-${platz}`, person, generation: s.generation + 1, platz });
    }
  }
  return segmente;
}
