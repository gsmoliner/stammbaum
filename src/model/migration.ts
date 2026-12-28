import { uebernimmHobbys } from "@/model/hobby";
import { ausNotiz, mitKirchenbuch } from "@/model/kirchenbuch";
import type { Stammbaum, VerlaufEintrag } from "@/model/typen";
import { uebernimmVulgonamen } from "@/model/vulgo";

/** Aufbau bis 0.16.0: Der Verlauf hielt nur fest, welcher Datensatz geändert wurde. */
interface EintragV1 {
  zeit: string;
  von: string;
  art: "neu" | "geaendert" | "geloescht";
  id: string;
}

type StammbaumV1 = Omit<Stammbaum, "schemaVersion" | "verlauf"> & { schemaVersion: 1; verlauf?: EintragV1[] };
type StammbaumV2 = Omit<Stammbaum, "schemaVersion"> & { schemaVersion: 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 };

/** Hebt ältere Daten auf den heutigen Aufbau. Gleiche Daten ergeben immer dasselbe Ergebnis. */
export function migriere(alt: StammbaumV1 | StammbaumV2 | Stammbaum): Stammbaum {
  switch (alt.schemaVersion) {
    case 1:
      return migriere({ ...alt, schemaVersion: 2, verlauf: hebeVerlauf(alt) });
    case 2:
    case 3:
    case 4:
    case 5:
      // Dokumente (3), Vertrauliches und ausgeblendete Personen (4), Namensänderungen (5) und offene Fragen (6) kamen
      // dazu; Vorhandenes bleibt, wie es ist. „geb. …“ in den weiteren Namen wird nicht umgedeutet.
      return migriere({ ...alt, schemaVersion: 6 });
    case 6:
      // Kirchenbuch (7): Links aus übernommenen Funden standen bisher nur in der vertraulichen Notiz; die bleibt, wie sie ist.
      return migriere({
        ...alt,
        schemaVersion: 7,
        personen: Object.fromEntries(Object.entries(alt.personen).map(([id, p]) => [id, mitKirchenbuch(p, ausNotiz(p.vertraulich))])),
      });
    case 7:
      // Vulgoname (8): stand bisher im Nachnamen, „Muster vlg. Hofbauer“. Was geändert wurde, steht im Verlauf.
      return migriere({ ...uebernimmVulgonamen({ ...alt, schemaVersion: 12 }), schemaVersion: 9 });
    case 8:
      // Höfe, Jahre zum Beruf und Vermögen (9) kamen dazu.
      return migriere({ ...alt, schemaVersion: 9 });
    case 9:
      // Hobby (10): stand bisher als eigene Zeile beim Beruf.
      return migriere({ ...uebernimmHobbys({ ...alt, schemaVersion: 12 }), schemaVersion: 10 });
    case 10:
    case 11:
      // Art der Elternschaft und zweites Elternpaar (11) sowie „Nicht verheiratet“ (12) kamen dazu.
      return { ...alt, schemaVersion: 12 };
    default:
      return alt;
  }
}

function hebeVerlauf(alt: StammbaumV1): VerlaufEintrag[] {
  const verlauf: VerlaufEintrag[] = [];
  for (const { zeit, von, art, id } of alt.verlauf ?? []) {
    let eintrag = verlauf.at(-1);
    if (eintrag?.zeit !== zeit) verlauf.push((eintrag = { zeit, von, text: "Geändert", personen: [] }));
    if (id in alt.personen && !eintrag.personen.includes(id)) eintrag.personen.push(id);
    if (art === "geloescht") eintrag.geloescht = [...(eintrag.geloescht ?? []), id];
  }
  return verlauf;
}
