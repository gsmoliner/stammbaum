import { alleKinderVon, familienVon, kurzName, partnerIds } from "@/model/abfragen";
import { raeumeElternart } from "@/model/elternart";
import { ortsschluessel } from "@/model/orte";
import { titelVon } from "@/model/titel";
import type { Familie, Person, Stammbaum } from "@/model/typen";

/** Teil des Stammbaums ab einer Person. */
export interface Zweig {
  personId: string;
  /** Neben den Nachkommen auch Eltern, Großeltern und weiter zurück, ohne deren andere Kinder. */
  vorfahren?: boolean;
}

/** Die Person mit Partnern und allen Nachkommen samt deren Partnern, auf Wunsch auch die geraden Vorfahren. */
export function imZweig(baum: Stammbaum, { personId, vorfahren }: Zweig): { personen: Set<string>; familien: Set<string> } {
  const personen = new Set<string>();
  const familien = new Set<string>();
  const nimm = (f: Familie) => {
    familien.add(f.id);
    partnerIds(f).forEach((id) => personen.add(id));
  };
  const erledigt = new Set<string>();
  const hinunter = (id: string) => {
    const p = baum.personen[id];
    if (!p || erledigt.has(id)) return;
    erledigt.add(id);
    personen.add(id);
    for (const f of familienVon(baum, p)) {
      nimm(f);
      alleKinderVon(baum, f).forEach((k) => hinunter(k.id));
    }
  };
  const hinauf = (id: string) => {
    const f = baum.familien[baum.personen[id]?.elternFamilieId ?? ""];
    if (!f || familien.has(f.id)) return;
    nimm(f);
    partnerIds(f).forEach(hinauf);
  };
  hinunter(personId);
  if (vorfahren && personen.size) hinauf(personId);
  return { personen, familien };
}

/** Die Person mit Eltern, Großeltern und weiter zurück, ohne Geschwister und Partner. */
export function nurVorfahren(baum: Stammbaum, personId: string): Stammbaum {
  const personen = new Set([personId]);
  const familien = new Set<string>();
  const hinauf = (id: string) => {
    const f = baum.familien[baum.personen[id]?.elternFamilieId ?? ""];
    if (!f || familien.has(f.id)) return;
    familien.add(f.id);
    for (const p of partnerIds(f)) {
      personen.add(p);
      hinauf(p);
    }
  };
  hinauf(personId);
  return schneide(baum, { personId }, { personen, familien });
}

/** Alles außerhalb des Zweigs weglassen. Verweise nach draußen fallen weg, damit auch keine Kennungen übrig bleiben. */
export function schneideZu(baum: Stammbaum, zweig: Zweig): Stammbaum {
  return schneide(baum, zweig, imZweig(baum, zweig));
}

function schneide(baum: Stammbaum, zweig: Zweig, drin: ReturnType<typeof imZweig>): Stammbaum {
  const personen = Object.fromEntries(
    [...drin.personen].flatMap((id) => {
      const p = baum.personen[id];
      if (!p) return [];
      const neu: Person = { ...p, familienIds: p.familienIds.filter((f) => drin.familien.has(f)) };
      if (p.elternFamilieId && !drin.familien.has(p.elternFamilieId)) {
        delete neu.elternFamilieId;
        neu.elternNichtHier = true;
      }
      if (p.weitereElternFamilieId && !drin.familien.has(p.weitereElternFamilieId)) delete neu.weitereElternFamilieId;
      return [[id, raeumeElternart(neu, baum.familien)]];
    }),
  );
  const familien = Object.fromEntries(
    [...drin.familien].map((id) => [id, { ...baum.familien[id]!, kinderIds: baum.familien[id]!.kinderIds.filter((k) => k in personen) }]),
  );
  const medien = new Set(Object.values(personen).flatMap((p) => [...p.medienIds, ...(p.dokumentIds ?? [])]));
  const orte = new Set([...Object.values(personen), ...Object.values(familien)].flatMap((d) => d.ereignisse).flatMap((e) => (e.ort ? ortsschluessel(e.ort) : [])));
  const person = baum.personen[zweig.personId];
  return {
    ...baum,
    meta: { ...baum.meta, titel: person ? `Zweig ${kurzName(person)}` : titelVon(baum), stammpersonId: zweig.personId },
    personen,
    familien,
    medien: Object.fromEntries(Object.entries(baum.medien).filter(([id]) => medien.has(id))),
    orte: Object.fromEntries(Object.entries(baum.orte).filter(([schluessel]) => orte.has(schluessel))),
  };
}
