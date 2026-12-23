import { describe, expect, test } from "vitest";
import { aendereFamilie, loeschePerson } from "@/model/bearbeiten";
import { offenerPapierkorb, raeumeAuf, stelleWiederHer, tageUebrig } from "@/model/papierkorb";
import type { Stammbaum } from "@/model/typen";
import { baum, urheber, verknuepfungsfehler } from "./muster";

/** Inhalt ohne Angaben darüber, wer wann geändert hat. */
function inhalt({ personen, familien }: Stammbaum) {
  const ohne = (d: Record<string, object>) =>
    Object.fromEntries(
      Object.entries(d).map(([id, x]) => [
        id,
        { ...x, rev: 0, geaendert: "", geaendertVon: "", ...("familienIds" in x && { familienIds: [...(x.familienIds as string[])].sort() }) },
      ]),
    );
  return { personen: ohne(personen), familien: ohne(familien) };
}

const zurueck = (stand: Stammbaum) => stelleWiederHer(stand, stand.papierkorb.at(-1)!, urheber);

describe("Papierkorb", () => {
  test.each(Object.keys(baum.personen))("%s löschen und zurückholen stellt alles wieder her", (id) => {
    const wieder = zurueck(loeschePerson(baum, id, urheber));
    expect(inhalt(wieder)).toEqual(inhalt(baum));
    expect(wieder.papierkorb).toHaveLength(baum.papierkorb.length);
  });

  test("ein ganzes Paar lässt sich in beliebiger Reihenfolge zurückholen", () => {
    for (const f of Object.values(baum.familien).filter((x) => x.partner1Id && x.partner2Id)) {
      const weg = loeschePerson(loeschePerson(baum, f.partner1Id!, urheber), f.partner2Id!, urheber);
      expect(verknuepfungsfehler(weg)).toEqual([]);
      for (const reihe of [[0, 1], [1, 0]]) {
        let stand = weg;
        for (const i of reihe) {
          stand = stelleWiederHer(stand, weg.papierkorb.slice(-2)[i]!, urheber);
          expect(verknuepfungsfehler(stand)).toEqual([]);
        }
        expect(Object.keys(stand.personen).sort()).toEqual(Object.keys(baum.personen).sort());
        expect(stand.familien[f.id]!.kinderIds).toEqual(f.kinderIds);
      }
    }
  });

  test("Frist: 30 Tage, danach räumt die nächste Änderung auf", () => {
    const weg = loeschePerson(baum, "p_maria", { ...urheber, zeit: "2026-01-01T12:00:00.000Z" });
    expect(tageUebrig(weg.papierkorb.at(-1)!, "2026-01-01T12:00:00.000Z")).toBe(30);
    expect(offenerPapierkorb(weg, "2026-01-31T11:00:00.000Z")).toHaveLength(1);
    expect(raeumeAuf(weg, "2026-01-31T11:00:00.000Z")).toBe(weg);
    expect(offenerPapierkorb(weg, "2026-01-31T13:00:00.000Z")).toHaveLength(0);
    expect(raeumeAuf(weg, "2026-01-31T13:00:00.000Z").papierkorb).toHaveLength(0);
  });
});

describe("Familie ändern", () => {
  const mitKindern = Object.values(baum.familien).find((f) => f.partner1Id && f.partner2Id && f.kinderIds.length >= 2)!;
  const unveraendert = { ereignisse: mitKindern.ereignisse, notiz: mitKindern.notiz, kinderIds: mitKindern.kinderIds, entfernt: [] };

  test("Kinder umreihen; ein inzwischen ergänztes Kind geht nicht verloren", () => {
    const [erstes, ...rest] = mitKindern.kinderIds;
    const stand = aendereFamilie(baum, mitKindern.id, { ...unveraendert, kinderIds: rest }, urheber);
    expect(stand.familien[mitKindern.id]!.kinderIds).toEqual([...rest, erstes]);
    expect(verknuepfungsfehler(stand)).toEqual([]);
  });

  test("ein Kind lösen lässt die übrige Familie bestehen", () => {
    const kind = mitKindern.kinderIds[0]!;
    const stand = aendereFamilie(baum, mitKindern.id, { ...unveraendert, entfernt: [kind] }, urheber);
    expect(stand.personen[kind]!.elternFamilieId).toBeUndefined();
    expect(stand.papierkorb).toHaveLength(baum.papierkorb.length);
    expect(verknuepfungsfehler(stand)).toEqual([]);
  });

  test("entfällt die Familie ganz, lässt sie sich samt Heirat zurückholen", () => {
    const entfernt = [mitKindern.partner1Id!, ...mitKindern.kinderIds];
    const stand = aendereFamilie(baum, mitKindern.id, { ...unveraendert, entfernt }, urheber);
    expect(stand.familien[mitKindern.id]).toBeUndefined();
    expect(verknuepfungsfehler(stand)).toEqual([]);
    expect(inhalt(zurueck(stand))).toEqual(inhalt(baum));
  });
});
