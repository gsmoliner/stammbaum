import { expect, test } from "vitest";
import { elternVon } from "@/model/abfragen";
import { nachkommen, zweigenden } from "@/model/wandern";
import { geheWeiter, wanderweg, type Weg } from "@/stand/weg";
import { baum } from "./muster";

const wege = (...pfade: string[]) =>
  pfade.reduce<Weg>((weg, pfad, i) => geheWeiter(weg, { schluessel: `k${i}`, pfad }, "PUSH"), { halte: [], stelle: -1, spur: [] });

test("Zweigenden: niemand liegt weiter weg, und die Ausgangsperson ist nie dabei", () => {
  for (const start of Object.values(baum.personen)) {
    for (const wohin of ["zurueck", "vor"] as const) {
      const naechste = (x: typeof start) => (wohin === "zurueck" ? elternVon(baum, x) : nachkommen(baum, x));
      const enden = zweigenden(baum, start, wohin);
      expect(enden.length > 0).toBe(naechste(start).length > 0);
      expect(enden.map((e) => e.person)).not.toContain(start);
      if (!enden.length) continue;
      const weit = Math.max(...enden.map((e) => e.generationen));
      for (const e of enden) if (e.generationen === weit) expect(naechste(e.person)).toEqual([]);
      // Höchstens eine Person aus einer näheren Generation: wer am frühesten oder spätesten geboren ist.
      expect(enden.filter((e) => e.generationen < weit).length).toBeLessThanOrEqual(1);
    }
  }
});

test("Zweigenden kommen auch bei Kreisen in den Daten zu einem Ende", () => {
  const kreis = structuredClone(baum);
  const { elternFamilieId } = kreis.personen.p_peter!;
  kreis.personen.p_friedrich!.elternFamilieId = elternFamilieId;
  expect(zweigenden(kreis, kreis.personen.p_peter!, "zurueck").length).toBeGreaterThan(0);
});

test("Wanderweg: wächst, kürzt sich beim Zurückspringen und beginnt nach anderen Seiten neu", () => {
  const los = ["/baum/p_peter", "/baum/p_friedrich", "/baum/p_karl"];
  expect(wanderweg(baum, wege(...los))).toEqual(["p_peter", "p_friedrich", "p_karl"]);
  expect(wanderweg(baum, wege(...los, "/baum/p_friedrich"))).toEqual(["p_peter", "p_friedrich"]);
  expect(wanderweg(baum, wege(...los, "/baum/alle?person=p_karl", "/baum/p_karl?gross=1", "/baum/p_karl"))).toEqual(["p_peter", "p_friedrich", "p_karl"]);
  expect(wanderweg(baum, wege(...los, "/personen", "/baum/p_maria"))).toEqual(["p_maria"]);
  expect(wanderweg(baum, { ...wege(...los), stelle: 1 })).toEqual(["p_peter", "p_friedrich"]);
});
