import { describe, expect, test } from "vitest";
import { exportiereGedcom } from "@/gedcom/export";
import { importiereGedcom } from "@/gedcom/import";
import { auszug } from "@/model/auszug";
import { speicherePerson } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { alleHoefe, alsEintrag, entferneBesitzer, farbenFuer, hofansicht, hofVon, hofzeilen, loescheHof, speichereBesitzer, speichereHof, verbindungen } from "@/model/hoefe";
import { migriere } from "@/model/migration";
import { stelleWiederHer } from "@/model/papierkorb";
import type { Person, Stammbaum } from "@/model/typen";
import { protokolliere, zurueckZu } from "@/model/verlauf";
import { fuehreZusammen } from "@/model/zusammenfuehren";
import { baum, urheber } from "./muster";

const JAHR = 2026;
const mit = (id: string, felder: Partial<Person>, b = baum) => speicherePerson(b, { ...b.personen[id]!, ...felder }, urheber);
/** Vater und Sohn vom selben Hof, noch nichts eingetragen. */
const amHof = mit("p_karl", { vulgoname: "Oberhof" }, mit("p_johann", { vulgoname: "Oberhof" }));
const kurz = (b: Stammbaum, name: string) => hofansicht(b, name, JAHR).abschnitte.map((a) => [a.name, a.jahre, a.stand]);

describe("Ansicht eines Hofs", () => {
  test("Eingetragenes mit Lücke, Vermutetes und Leuten außerhalb des Stammbaums", () => {
    expect(kurz(baum, "Lindenhof").map((z) => z[2])).toEqual(["bestaetigt", "bestaetigt", "vermutet"]);
    expect(kurz(baum, "Mühle")).toEqual([
      ["Matthias Probe", "ab 1862", "bestaetigt"],
      ["Franz Beispiel", "1895 – 1930", "bestaetigt"],
      ["Nicht bekannt", "1930 – 1933", "offen"],
      ["Georg Beispiel", "1933 – 1977", "bestaetigt"],
    ]);
  });

  test("bestätigen macht aus dem Vorschlag einen Eintrag, der Rest bleibt geschätzt", () => {
    const [erster, zweiter] = hofansicht(amHof, "Oberhof", JAHR).abschnitte;
    expect([erster!.person?.id, zweiter!.person?.id, zweiter!.wie]).toEqual(["p_johann", "p_karl", "an den Sohn"]);
    const danach = speichereBesitzer(amHof, "Oberhof", alsEintrag(erster!, JAHR), urheber);
    expect(kurz(danach, "Oberhof")).toEqual([[erster!.name, erster!.jahre, "bestaetigt"], [zweiter!.name, zweiter!.jahre, "vermutet"]]);
  });

  test("Geschätztes weicht dem, was eingetragen ist", () => {
    const b = speichereBesitzer(amHof, "Oberhof", { id: "b", personId: "p_johann", name: "Johann", von: leseDatum("1890"), bis: leseDatum("1920") }, urheber);
    expect(hofansicht(b, "Oberhof", JAHR).abschnitte[1]).toMatchObject({ von: 1920, stand: "vermutet" });
  });

  test("„Gehört nicht hierher“ gilt auch für den Vorschlag, bis ihn jemand wieder einträgt", () => {
    const [, zweiter] = hofansicht(amHof, "Oberhof", JAHR).abschnitte;
    const ohne = entferneBesitzer(amHof, "Oberhof", zweiter!, urheber);
    expect(hofansicht(ohne, "Oberhof", JAHR)).toMatchObject({ abschnitte: [{ person: { id: "p_johann" } }], weitere: [{ id: "p_karl" }] });
    const wieder = speichereBesitzer(ohne, "Oberhof", alsEintrag(zweiter!, JAHR), urheber);
    expect(hofVon(wieder, "Oberhof")!.keineBesitzer).toBeUndefined();
  });
});

test("Personenkarte: Eingetragenes sicher, Geschätztes „vermutlich“, aus Sicht der Person", () => {
  const satz = (b: Stammbaum, id: string) => hofzeilen(b, id, JAHR).map((z) => `${z.davor} ${z.hof}${z.danach}`);
  expect(satz(baum, "p_karl")).toEqual(["Hatte den Hof Lindenhof, 1928 – 1960, von den Eltern übernommen"]);
  expect(satz(baum, "p_leopold")).toEqual(["Hatte vermutlich den Hof Lindenhof, um 1960 – 1999, von den Schwiegereltern übernommen"]);
  expect(satz(baum, "p_rosa")).toEqual([]);
  // Auf zwei Höfen, einmal eingetragen, einmal geschätzt.
  expect(satz(amHof, "p_johann")).toHaveLength(2);
  const heute = speichereBesitzer(baum, "Neuhof", { id: "b", personId: "p_peter", name: "Peter", von: leseDatum("1995") }, urheber);
  expect(satz(heute, "p_peter")).toEqual(["Hat den Hof Neuhof, seit 1995"]);
  const ohneJahre = speichereBesitzer(baum, "Neuhof", { id: "b", personId: "p_peter", name: "Peter", wie: "gekauft" }, urheber);
  expect(satz(ohneJahre, "p_peter")).toEqual(["Hatte den Hof Neuhof, gekauft"]);
});

test("Verbindungen: Wer auf dem einen Hof daheim ist und auf den anderen kommt", () => {
  const hoefe = alleHoefe(baum, JAHR);
  expect(hoefe.map((h) => h.name).sort()).toEqual(["Lindenhof", "Mühle"]);
  for (const v of verbindungen(baum, hoefe)) expect(v.von).not.toBe(v.nach);
  expect(farbenFuer(hoefe).size).toBeLessThanOrEqual(3);
});

describe("Ändern", () => {
  test("ein neuer Hofname gilt auch bei den Personen", () => {
    const b = speichereHof(amHof, "Oberhof", { name: "Unterhof", art: "Hube" }, urheber);
    expect([b.personen.p_johann!.vulgoname, b.personen.p_karl!.vulgoname]).toEqual(["Unterhof", "Unterhof"]);
    expect(hofVon(b, "Unterhof")).toMatchObject({ art: "Hube" });
    expect(hofVon(b, "Oberhof")).toBeUndefined();
  });

  test("löschen legt in den Papierkorb, zurückholen und Rückweg stellen alles her", () => {
    const weg = loescheHof(baum, "Lindenhof", urheber);
    expect(hofVon(weg, "Lindenhof")).toBeUndefined();
    const wieder = stelleWiederHer(weg, weg.papierkorb.at(-1)!, urheber);
    expect(hofVon(wieder, "Lindenhof")!.besitzer).toEqual(hofVon(baum, "Lindenhof")!.besitzer);
    const vorher = protokolliere(baum, weg, urheber, "gelöscht");
    expect(hofVon(zurueckZu(vorher, baum.verlauf.length - 1, urheber), "Lindenhof")!.besitzer).toEqual(hofVon(baum, "Lindenhof")!.besitzer);
  });

  test("zwei Geräte tragen zum selben Hof Verschiedenes ein: beides bleibt", () => {
    const hier = speichereBesitzer(amHof, "Oberhof", { id: "b_hier", name: "Anna Probe" }, urheber);
    const dort = speichereHof(speichereBesitzer(amHof, "Oberhof", { id: "b_dort", name: "Josef Probe" }, urheber), "Oberhof", { name: "Oberhof", art: "Keusche" }, urheber);
    const { baum: b, streit } = fuehreZusammen(amHof, hier, dort, urheber);
    expect(streit).toEqual([]);
    expect(Object.values(b.hoefe!).filter((h) => h.name === "Oberhof")).toHaveLength(1);
    expect(hofVon(b, "Oberhof")).toMatchObject({ art: "Keusche" });
    expect(hofVon(b, "Oberhof")!.besitzer.map((x) => x.id).sort()).toEqual(["b_dort", "b_hier"]);
  });
});

test("Gäste sehen weder Höfe noch Vermögen, auch nicht bei Verstorbenen oder im Verlauf", () => {
  const voll = mit("p_johann", { vermoegen: "Geheimer Betrag", berufVon: "1890", berufBis: "1920" });
  const text = JSON.stringify(auszug(protokolliere(baum, voll, urheber, "geändert"), new Set(Object.keys(baum.personen)), JAHR, { lebende: "alles" }));
  expect(text).not.toContain("Geheimer Betrag");
  expect(text).not.toContain("14 Hektar");
  expect(text).not.toContain("hoefe");
  expect(text).not.toContain("vermoegen");
});

test("ältere Dateien ohne Höfe werden auf die neue Fassung gehoben", () => {
  const { hoefe: _hoefe, ...alt } = baum;
  expect(_hoefe).toBeDefined();
  const neu = migriere({ ...alt, schemaVersion: 8 } as unknown as Stammbaum);
  expect(neu.schemaVersion).toBe(11);
  expect(neu.personen).toEqual(baum.personen);
  expect(alleHoefe(neu)).toEqual([]);
});

test("Jahre im Beruf und Vermögen überstehen Ausgeben und Einlesen", () => {
  const b = mit("p_johann", { vermoegen: "Haus und\nzwei Wiesen", berufVon: "um 1890", berufBis: "1920" });
  const zurueck = importiereGedcom(exportiereGedcom(b, "0"), urheber);
  const p = Object.values(zurueck.baum.personen).find((x) => x.vermoegen);
  expect(p).toMatchObject({ vermoegen: "Haus und\nzwei Wiesen", berufVon: "um 1890", berufBis: "1920" });
});
