import { expect, test } from "vitest";
import { auszug } from "@/model/auszug";
import { hakeFrageAb, stelleFrage } from "@/model/fragen";
import { migriere } from "@/model/migration";
import { fuehreZusammen } from "@/model/zusammenfuehren";
import { baum } from "./muster";

const wer = { von: "x", zeit: "2026-12-25T10:00:00.000Z" };

test("Offene Fragen: merken, abhaken, wieder öffnen; Gäste sehen sie nie", () => {
  const eins = stelleFrage(baum, "Wo geheiratet?", "p_peter", "z");
  const { id } = eins.fragen![0]!;
  expect(eins.fragen).toEqual([{ id, text: "Wo geheiratet?", personId: "p_peter" }]);
  const ab = hakeFrageAb(eins, id, true, "z");
  expect(ab.fragen![0]!.erledigt).toBe(true);
  expect(hakeFrageAb(ab, id, false, "z").fragen).toEqual(eins.fragen);
  expect(JSON.stringify(auszug(eins, new Set()))).not.toContain("Wo geheiratet?");
});

test("Offene Fragen von zwei Geräten kommen zusammen, Abgehaktes bleibt abgehakt", () => {
  const alt = stelleFrage(baum, "Erste", undefined, "z");
  const hier = stelleFrage(alt, "Von hier", undefined, "z");
  const dort = hakeFrageAb(stelleFrage(alt, "Von dort", undefined, "z"), alt.fragen![0]!.id, true, "z");
  const { baum: neu, streit } = fuehreZusammen(alt, hier, dort, wer);
  expect(streit).toEqual([]);
  expect(neu.fragen!.map((f) => [f.text, !!f.erledigt])).toEqual([["Erste", true], ["Von dort", false], ["Von hier", false]]);
  expect("fragen" in fuehreZusammen(baum, baum, baum, wer).baum).toBe(false);
});

test("Ältere Daten ohne Fragen bleiben unverändert", () => {
  expect(migriere({ ...baum, schemaVersion: 5 })).toEqual({ ...baum, schemaVersion: 12 });
});
