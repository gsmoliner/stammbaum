import { expect, test } from "vitest";
import { exportiereGedcom } from "@/gedcom/export";
import { importiereGedcom } from "@/gedcom/import";
import { auszug } from "@/model/auszug";
import { speicherePerson } from "@/model/bearbeiten";
import { HOBBY_TEXT, hobbyUebernahmen, nimmHobbysZurueck, trenneHobby } from "@/model/hobby";
import { migriere } from "@/model/migration";
import type { Person, Stammbaum } from "@/model/typen";
import { VULGO_TEXT } from "@/model/vulgo";
import { baum, urheber } from "./muster";

const mit = (id: string, felder: Partial<Person>, b = baum) => speicherePerson(b, { ...b.personen[id]!, ...felder }, urheber);
const alt = (b: Stammbaum, schemaVersion: number) => ({ ...b, schemaVersion }) as unknown as Parameters<typeof migriere>[0];
const BERUF = "Tischler - seit 2015 in Pension\nHobby - Drachenbau - Trommler bei „Probe“";

test("nur eine eigene Zeile, die mit „Hobby“ beginnt, zählt", () => {
  expect(trenneHobby(BERUF)).toEqual({ beruf: "Tischler - seit 2015 in Pension", hobby: "Drachenbau - Trommler bei „Probe“" });
  expect(trenneHobby("Hobbys: Lesen\nBäcker\nHobby Singen")).toEqual({ beruf: "Bäcker", hobby: "Lesen\nSingen" });
  expect(trenneHobby("Hobby – Lesen")).toEqual({ beruf: undefined, hobby: "Lesen" });
  for (const beruf of [undefined, "", "Tischler", "Hobby", "Hobbyfotograf", "Tischler, Hobby Lesen"]) expect(trenneHobby(beruf)).toBeUndefined();
});

test("Umstellung: überall dasselbe Ergebnis, im Verlauf, zurücknehmbar; Eingetragenes bleibt", () => {
  const vorher = mit("p_peter", { beruf: BERUF }, mit("p_karl", { beruf: "Bauer\nHobby: Lesen", hobby: "Singen" }));
  const neu = migriere(alt(vorher, 9));
  expect(neu.schemaVersion).toBe(10);
  expect(JSON.stringify(migriere(alt(JSON.parse(JSON.stringify(vorher)) as Stammbaum, 9)))).toBe(JSON.stringify(neu));
  expect(neu.personen.p_peter).toMatchObject({ beruf: "Tischler - seit 2015 in Pension", hobby: "Drachenbau - Trommler bei „Probe“" });
  expect(neu.personen.p_karl).toEqual(vorher.personen.p_karl);
  expect(neu.verlauf.at(-1)).toMatchObject({ text: HOBBY_TEXT, von: "lokal", zeit: vorher.meta.geaendert });
  expect(hobbyUebernahmen(neu).liste.map((u) => u.person.id)).toEqual(["p_peter"]);

  const zurueck = nimmHobbysZurueck(neu, urheber);
  expect(zurueck.personen.p_peter!.beruf).toBe(BERUF);
  expect(zurueck.personen.p_peter!.hobby).toBeUndefined();
  expect(hobbyUebernahmen(zurueck).liste).toEqual([]);
  // Wer seither etwas geändert hat, behält es.
  const spaeter = mit("p_peter", { hobby: "Malen" }, neu);
  expect(nimmHobbysZurueck(spaeter, urheber).personen.p_peter!.hobby).toBe("Malen");
});

test("aus einer Fassung ohne Vulgonamen laufen beide Umstellungen", () => {
  const neu = migriere(alt(mit("p_peter", { nachname: "Muster vlg. Linde", beruf: "Hobby - Lesen" }), 7));
  expect(neu.schemaVersion).toBe(10);
  expect(neu.personen.p_peter).toMatchObject({ nachname: "Muster", vulgoname: "Linde", hobby: "Lesen" });
  expect(neu.personen.p_peter).not.toHaveProperty("beruf");
  expect(neu.verlauf.slice(-2).map((e) => e.text)).toEqual([VULGO_TEXT, HOBBY_TEXT]);
});

test("ohne Hobby ändert die Umstellung nichts", () => expect(migriere(alt(baum, 9))).toEqual(baum));

test("Hobby übersteht Ausgeben und Einlesen, auch mehrzeilig; aus WinAhnen kommt es vom Beruf", () => {
  const lies = (b: Stammbaum) => Object.values(importiereGedcom(exportiereGedcom(b, "0"), urheber).baum.personen).find((p) => p.hobby);
  expect(lies(mit("p_johann", { beruf: "Bauer", hobby: "Lesen\nSingen" }))).toMatchObject({ beruf: "Bauer", hobby: "Lesen\nSingen" });
  expect(lies(mit("p_johann", { beruf: BERUF }))).toMatchObject({ beruf: "Tischler - seit 2015 in Pension", hobby: "Drachenbau - Trommler bei „Probe“" });
});

test("Gäste sehen das Hobby nur bei Verstorbenen", () => {
  const gast = auszug(mit("p_johann", { hobby: "Lesen" }, mit("p_peter", { hobby: "Malen" })), new Set(), 2026, { lebende: "alles" });
  expect(gast.personen.p_johann!.hobby).toBe("Lesen");
  expect(JSON.stringify(gast)).not.toContain("Malen");
});
