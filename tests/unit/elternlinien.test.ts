import { describe, expect, test } from "vitest";
import { berechneBaum, type Baumbild } from "@/model/baumlayout";
import { ohneElternangaben } from "@/model/elternart";
import { ergaenzeWeitereEltern, neuePerson, setzeElternart, setzeWeitereEltern } from "@/model/bearbeiten";
import { berechneGesamtbild } from "@/model/gesamtlayout";
import type { Richtung } from "@/model/richtung";
import { baum as muster, urheber } from "./muster";

// Peter hat eine Stiefmutter, Thomas Adoptiveltern und dazu leibliche.
let baum = setzeWeitereEltern(muster, "p_peter", "f_friedrich2", { p_ingrid: "stief" }, urheber);
baum = setzeElternart(baum, "p_thomas", { p_friedrich: "adoptiv", p_ingrid: "adoptiv" }, urheber);
for (const [id, rolle, geschlecht] of [["p_berta", "mutter", "w"], ["p_emil", "vater", "m"]] as const) {
  baum = ergaenzeWeitereEltern(baum, "p_thomas", { ...neuePerson({ vorname: id, geschlecht }, urheber), id }, rolle, undefined, urheber);
}
const ohne = ohneElternangaben(baum);
const RICHTUNGEN: Richtung[] = ["runter", "hoch", "rechts", "links"];

function pruefe({ kaesten, linien, rahmen }: Baumbild) {
  for (const liste of [kaesten, linien]) {
    const schluessel = liste.map((x) => x.schluessel);
    expect(new Set(schluessel).size).toBe(schluessel.length);
  }
  expect(linien.every((l) => !!l.gestrichelt === !!l.schild)).toBe(true);
  for (const { schild } of linien) {
    if (!schild) continue;
    expect(schild.x).toBeGreaterThan(rahmen.x);
    expect(schild.x).toBeLessThan(rahmen.x + rahmen.breite);
    expect(schild.y).toBeGreaterThan(rahmen.y);
    expect(schild.y).toBeLessThan(rahmen.y + rahmen.hoehe);
  }
  return linien.flatMap((l) => l.schild?.text ?? []).sort();
}

describe.each(RICHTUNGEN)("Richtung %s", (richtung) => {
  test("im Baum stehen beide Elternpaare", () => {
    const thomas = berechneBaum(baum, "p_thomas", { mitPartnern: true, richtung });
    expect(pruefe(thomas)).toEqual(["adoptiert"]);
    for (const id of ["p_emil", "p_berta", "p_friedrich", "p_ingrid"]) expect(thomas.kaesten.filter((k) => k.personId === id && !k.fehlt)).toHaveLength(1);
    expect(pruefe(berechneBaum(baum, "p_peter", { mitPartnern: true, richtung }))).toEqual(["Stiefmutter"]);
  });

  test.each([false, true])("im ganzen Stammbaum, getrennt: %s", (getrennt) => {
    const bild = berechneGesamtbild(baum, "p_friedrich", false, richtung, getrennt);
    expect(pruefe(bild)).toEqual(["Stiefmutter", "adoptiert"]);
    expect(new Set(bild.kaesten.map((k) => k.personId))).toEqual(new Set(Object.keys(baum.personen)));
  });
});

test("ausgeschaltet bleibt alles wie bei leiblichen Eltern, und niemand fehlt im ganzen Stammbaum", () => {
  expect(pruefe(berechneBaum(ohne, "p_thomas", { mitPartnern: true, richtung: "runter" }))).toEqual([]);
  const bild = berechneGesamtbild(ohne, "p_friedrich");
  expect(pruefe(bild)).toEqual([]);
  expect(new Set(bild.kaesten.map((k) => k.personId))).toEqual(new Set(Object.keys(baum.personen)));
});
