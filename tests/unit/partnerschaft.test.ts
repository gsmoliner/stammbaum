import { expect, test } from "vitest";
import { ereignis } from "@/model/abfragen";
import { aendereFamilie, neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { leererStammbaum } from "@/model/leer";
import { nameMitGeburtsname } from "@/model/namen";
import { aendertEtwas, fielenWeg, liesPartnerschaft, setzePartnerschaft, wahlenNachScheidung, type Partnerschaft } from "@/model/partnerschaft";
import type { Ereignis, Stammbaum } from "@/model/typen";

const wer = { von: "test", zeit: "2026-12-28T10:00:00Z" };
const hanna = neuePerson({ vorname: "Hanna", nachname: "Muster", geschlecht: "w" }, wer);
const paul = neuePerson({ vorname: "Paul", nachname: "Beispiel", geschlecht: "m" }, wer);
const paar = verknuepfe(speicherePerson(leererStammbaum("Test", wer.zeit), hanna, wer), hanna.id, paul, "partner", wer);
const familie = (b: Stammbaum) => Object.values(b.familien)[0]!;
const mit = (...ereignisse: Ereignis[]) => aendereFamilie(paar, familie(paar).id, { ereignisse, kinderIds: [], entfernt: [] }, wer);
const setze = (b: Stammbaum, neu: Partial<Partnerschaft>) => setzePartnerschaft(b, familie(b).id, { ...liesPartnerschaft(familie(b)), ...neu }, wer);
const arten = (b: Stammbaum) => familie(b).ereignisse.map((e) => e.art);

test("Heirat und Scheidung gelten auch ohne Datum und Ort", () => {
  expect(arten(setze(paar, { stand: "verheiratet" }))).toEqual(["heirat"]);
  const geschieden = setze(setze(paar, { stand: "verheiratet" }), { stand: "geschieden" });
  expect(arten(geschieden)).toEqual(["heirat", "scheidung"]);
  expect(liesPartnerschaft(familie(geschieden)).stand).toBe("geschieden");
  // Ohne eingetragene Heirat kommt nichts Unbekanntes dazu.
  expect(arten(setze(paar, { stand: "geschieden" }))).toEqual(["scheidung"]);
});

test("Leere Felder löschen die Heirat nicht, „Nicht verheiratet“ schon", () => {
  const b = setze(paar, { stand: "verheiratet", heirat: { datum: "4.5.1980", ort: "Musterstadt" } });
  expect(ereignis(familie(b), "heirat")).toMatchObject({ datum: { text: "4.5.1980" }, ort: "Musterstadt" });
  const leer = setze(b, { heirat: { datum: "", ort: "" } });
  expect(Object.keys(ereignis(familie(leer), "heirat")!).sort()).toEqual(["art", "id"]);
  expect(fielenWeg(familie(b), "unverheiratet")).toEqual(["heirat"]);
  expect(arten(setze(b, { stand: "unverheiratet" }))).toEqual([]);
  expect(arten(setze(setze(b, { stand: "geschieden" }), { stand: "verheiratet" }))).toEqual(["heirat"]);
});

test("Ohne Änderung bleibt der Stammbaum derselbe, Übriges und andere Angaben bleiben", () => {
  expect(setze(paar, {})).toBe(paar);
  expect(setze(paar, { stand: "unverheiratet" })).toBe(paar);
  const b = mit({ id: "h", art: "heirat", notiz: "In der Kapelle" }, { id: "s", art: "sonstiges", notiz: "Verlobung" });
  expect(aendertEtwas(familie(b), liesPartnerschaft(familie(b)))).toBe(false);
  expect(familie(setze(b, { stand: "geschieden", scheidung: { datum: "1990", ort: "" } })).ereignisse).toMatchObject([
    { id: "h", notiz: "In der Kapelle" }, { art: "scheidung", datum: { text: "1990" } }, { id: "s", notiz: "Verlobung" },
  ]);
});

test("Namen nach Heirat und Scheidung nur auf Wunsch", () => {
  const b = setze(paar, { stand: "verheiratet", heirat: { datum: "1980", ort: "" }, nachHeirat: { [hanna.id]: "partner" } });
  expect(b.personen[hanna.id]!.namen).toMatchObject([{ name: "Beispiel", anlass: "heirat" }]);
  expect(b.personen[paul.id]!.namen).toBeUndefined();
  const p = { ...liesPartnerschaft(familie(b)), stand: "geschieden" as const };
  // Paul hat seinen Namen behalten, bei ihm gibt es nichts zu fragen.
  expect(wahlenNachScheidung(b, familie(b), p).map((w) => [w.person.id, w.wahl.map((x) => x.text)])).toEqual([[hanna.id, ["Weiter Beispiel", "Wieder Muster", "Nicht bekannt"]]]);
  expect(setze(b, p).personen[hanna.id]).toBe(b.personen[hanna.id]);
  const wieder = setze(b, { ...p, scheidung: { datum: "1990", ort: "" }, nachScheidung: { [hanna.id]: "wieder Muster" } });
  expect(wieder.personen[hanna.id]!.namen).toMatchObject([{ anlass: "heirat" }, { name: "Muster", anlass: "scheidung", datum: { text: "1990" } }]);
  expect(nameMitGeburtsname(wieder.personen[hanna.id]!)).toBe("Hanna Muster");
  // Heirat und Scheidung in einem Zug.
  const beides = setze(paar, { stand: "geschieden", heirat: { datum: "1980", ort: "" }, nachHeirat: { [hanna.id]: "partner" }, nachScheidung: { [hanna.id]: "wieder Muster" } });
  expect(beides.personen[hanna.id]!.namen).toMatchObject([{ name: "Beispiel" }, { name: "Muster" }]);
});
