import type { Stammbaum, VerlaufEintrag } from "@/model/typen";

/** Aufbau bis 0.16.0: Der Verlauf hielt nur fest, welcher Datensatz geändert wurde. */
interface EintragV1 {
  zeit: string;
  von: string;
  art: "neu" | "geaendert" | "geloescht";
  id: string;
}

type StammbaumV1 = Omit<Stammbaum, "schemaVersion" | "verlauf"> & { schemaVersion: 1; verlauf?: EintragV1[] };

/** Hebt ältere Daten auf den heutigen Aufbau. Gleiche Daten ergeben immer dasselbe Ergebnis. */
export function migriere(alt: StammbaumV1): Stammbaum {
  const verlauf: VerlaufEintrag[] = [];
  for (const { zeit, von, art, id } of alt.verlauf ?? []) {
    let eintrag = verlauf.at(-1);
    if (eintrag?.zeit !== zeit) verlauf.push((eintrag = { zeit, von, text: "Geändert", personen: [] }));
    if (id in alt.personen && !eintrag.personen.includes(id)) eintrag.personen.push(id);
    if (art === "geloescht") eintrag.geloescht = [...(eintrag.geloescht ?? []), id];
  }
  return { ...alt, schemaVersion: 2, verlauf };
}
