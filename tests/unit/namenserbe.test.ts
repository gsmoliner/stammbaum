import { expect, test } from "vitest";
import { alleVornamen, erbfolge, hauptform, laengsteKette, verschwundene, vornamenVon } from "@/model/namenserbe";
import type { Person, Stammbaum } from "@/model/typen";
import { baum } from "./muster";

const vorlage = baum.personen.p_ignaz!;
const mensch = (id: string, vorname: string, geboren?: number): Person => ({
  ...vorlage,
  id,
  vorname,
  geschlecht: "m",
  ereignisse: geboren ? [{ id: `e_${id}`, art: "geburt", datum: { art: "genau", von: { j: geboren }, text: String(geboren) } }] : [],
});
/** Uropa Johann → Karl → Johannes → Hans → Paul → Johann. */
const personen = [mensch("a", "Johann", 1800), mensch("b", "Karl", 1830), mensch("c", "Johannes", 1860), mensch("d", "Hans Karl", 1890), mensch("e", "Paul", 1920), mensch("f", "Johann", 1950)];
const reihe: Stammbaum = {
  ...baum,
  personen: Object.fromEntries(personen.map((p, i) => [p.id, { ...p, elternFamilieId: i ? `f${i}` : undefined }])),
  familien: Object.fromEntries(personen.slice(1).map((p, i) => [`f${i + 1}`, { ...Object.values(baum.familien)[0]!, id: `f${i + 1}`, partner1Id: personen[i]!.id, partner2Id: undefined, kinderIds: [p.id] }])),
};
const namens = (name: string, alle = false) => alleVornamen(reihe, alle).find((n) => n.name === name)!;

test("Schreibweisen zählen zum selben Namen, eigene Namen bleiben eigen", () => {
  expect(hauptform("Joannes")).toBe("Johann");
  expect(hauptform("JOSEPH")).toBe("Josef");
  expect([hauptform("Gertraude"), hauptform("Matthaeus"), hauptform("Aloysia"), hauptform("Aloisius"), hauptform("Matteo")]).toEqual(["Gertrud", "Matthäus", "Aloisia", "Alois", "Matteo"]);
  expect(hauptform("Johanna")).toBe("Johanna");
  expect(hauptform("Matthäus")).not.toBe(hauptform("Matthias"));
  expect(namens("Johann")).toMatchObject({ formen: ["Johannes", "Hans"], zuletzt: 1950, geschlecht: "m" });
});

test("Platzhalter sind keine Namen, zweite Vornamen zählen nur auf Wunsch", () => {
  for (const kein of ["", "N.", "?", "Unbek.", "Unbekannt", "Namenlos"]) expect(vornamenVon(mensch("x", kein))).toEqual([]);
  expect(vornamenVon(mensch("x", "Anna Maria"))).toEqual(["Anna"]);
  expect(vornamenVon(mensch("x", "Anna Maria"), true)).toEqual(["Anna", "Maria"]);
  expect(namens("Karl").traeger).toHaveLength(1);
  expect(namens("Karl", true).traeger).toHaveLength(2);
});

test("Der Name kommt vom nächsten gleichnamigen Vorfahren", () => {
  const erben = erbfolge(reihe, namens("Johann"));
  expect(erben.map((e) => [e.person.id, e.herkunft, e.wege[0]?.map((p) => p.id)])).toEqual([
    ["a", "offen", undefined],
    ["c", "grosseltern", ["c", "b", "a"]],
    ["d", "eltern", ["d", "c"]],
    ["f", "grosseltern", ["f", "e", "d"]],
  ]);
  expect(laengsteKette(erben).map((p) => p.id)).toEqual(["c", "d"]);
  expect(erbfolge(reihe, namens("Paul"))[0]!.herkunft).toBe("neu");
});

test("Verschwunden ist, was seit 60 Jahren niemand mehr bekam und ein Jahr hat", () => {
  const namen = alleVornamen(reihe);
  expect(verschwundene(namen, 2000).map((n) => n.name)).toEqual(["Karl", "Paul"]);
  expect(verschwundene(namen, 2010).map((n) => n.name)).toContain("Johann");
});
