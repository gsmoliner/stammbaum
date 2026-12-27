import { besonderesElternwort } from "@/model/elternart";
import { vaterUndMutter } from "@/model/seiten";
import type { Person, Stammbaum } from "@/model/typen";

export interface Segment {
  schluessel: string;
  person?: Person;
  /** 0 ist die Person selbst, 1 sind die Eltern. */
  generation: number;
  /** Platz in der Generation von links; der Vater steht immer links. */
  platz: number;
  /** „Adoptivvater“, „Stiefmutter“ …, wenn nicht leiblich. */
  wort?: string;
}

/** Vorfahren als Halbkreis. Unbekannte bleiben als leere Felder stehen, aber nur, wenn jemand dahinter bekannt sein könnte. */
export function berechneFaecher(baum: Stammbaum, start: Person, generationen: number): Segment[] {
  const segmente: Segment[] = [{ schluessel: "0-0", person: start, generation: 0, platz: 0 }];
  for (const s of segmente) {
    if (s.generation === generationen || !s.person) continue;
    const { vater, mutter } = vaterUndMutter(baum, s.person);
    for (const [i, person] of [vater, mutter].entries()) {
      const platz = s.platz * 2 + i;
      const wort = person && besonderesElternwort(s.person, person);
      segmente.push({ schluessel: `${s.generation + 1}-${platz}`, person, generation: s.generation + 1, platz, ...(wort && { wort }) });
    }
  }
  return segmente;
}
