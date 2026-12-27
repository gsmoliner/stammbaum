import { expect, test } from "vitest";
import { elternVon, familienVon, geschwisterVon, kinderVon, kurzName, partnerIn } from "@/model/abfragen";
import { begonnen, eingetragen, getaneSchritte, hatNamen, partnerschaften, personAus, plaetze, trageEin, type Entwurf, type Schritt } from "@/model/anfang";
import { speicherePerson } from "@/model/bearbeiten";
import { leererStammbaum } from "@/model/leer";
import type { Stammbaum } from "@/model/typen";

const wer = { von: "test", zeit: "2026-12-28T10:00:00Z" };
const ich = personAus({ nachname: "" }, { vorname: "Hanna", nachname: "Muster", geschlecht: "w", geburt: "um 1960" }, wer);
const anfang = speicherePerson(leererStammbaum("Test", wer.zeit), ich, wer);
const jetzt = (baum: Stammbaum) => baum.personen[ich.id]!;

function trage(baum: Stammbaum, schritt: Schritt, welcher: string, entwurf: Entwurf) {
  const platz = plaetze(baum, jetzt(baum), schritt, {}).find((p) => `${p.wer} ${p.dazu ?? ""}`.trim() === welcher)!;
  return trageEin(baum, platz, entwurf, personAus(platz, entwurf, wer), wer);
}
const namen = (baum: Stammbaum, schritt: Schritt) => eingetragen(baum, jetzt(baum), schritt).map(({ person, wort }) => `${wort}: ${kurzName(person)}`);

test("Schritt für Schritt bis zu den Großeltern", () => {
  let b = trage(anfang, "familie", "Partner/in", { vorname: "Paul", nachname: "Beispiel", geschlecht: "m" });
  // Der Nachname des Vaters ist vorgeschlagen.
  b = trage(b, "familie", "Kind", { vorname: "Tom", geschlecht: "m" });
  expect(namen(b, "familie")).toEqual(["Partner: Paul Beispiel", "Sohn: Tom Beispiel"]);
  expect(Object.keys(b.familien)).toHaveLength(1);

  // Zuerst die Geschwister, dann die Eltern: Alle gehören danach zusammen.
  b = trage(b, "geschwister", "Bruder oder Schwester", { vorname: "Karl", geschlecht: "m" });
  expect(plaetze(b, jetzt(b), "grosseltern")).toEqual([]);
  b = trage(b, "eltern", "Vater", { vorname: "Josef", geburt: "1935", tod: "2010" });
  b = trage(b, "eltern", "Mutter", { vorname: "Anna", nachname: "Probe" });
  expect(plaetze(b, jetzt(b), "eltern")).toEqual([]);
  const karl = geschwisterVon(b, jetzt(b))[0]!.person;
  expect(elternVon(b, karl).map(kurzName)).toEqual(["Josef Muster", "Anna Probe"]);

  expect(plaetze(b, jetzt(b), "grosseltern").map((p) => `${p.wer}, ${p.dazu}`)).toEqual([
    "Großvater, Vater von Josef", "Großmutter, Mutter von Josef", "Großvater, Vater von Anna", "Großmutter, Mutter von Anna",
  ]);
  b = trage(b, "grosseltern", "Großvater Vater von Anna", {});
  expect(namen(b, "grosseltern")).toEqual(["Vater von Anna: Probe"]);
  expect([...getaneSchritte(b, jetzt(b))].sort()).toEqual(["eltern", "geschwister", "grosseltern"]);
  expect(getaneSchritte(anfang, ich).size).toBe(0);
});

test("Partner nach den Kindern: gehört zu ihnen, außer man wählt es ab", () => {
  const mitKind = trage(anfang, "familie", "Kind", { vorname: "Tom" });
  const eltern = (b: Stammbaum) => elternVon(b, Object.values(b.personen).find((p) => p.vorname === "Tom")!).map((p) => p.vorname).sort();
  const dabei = trage(mitKind, "familie", "Partner/in", { vorname: "Paul", geschlecht: "m" });
  expect([eltern(dabei), Object.keys(dabei.familien).length]).toEqual([["Hanna", "Paul"], 1]);
  const nicht = trage(mitKind, "familie", "Partner/in", { vorname: "Paul", nichtElternteil: true });
  expect([eltern(nicht), Object.keys(nicht.familien).length]).toEqual([["Hanna"], 2]);
});

test("Kind aus einer früheren Partnerschaft oder mit unbekanntem Elternteil", () => {
  let b = trage(anfang, "familie", "Partner/in", { vorname: "Paul", geschlecht: "m" });
  b = trage(b, "familie", "Weitere/r Partner/in", { vorname: "Max", geschlecht: "m" });
  const [paul, max] = partnerschaften(b, jetzt(b)).map((p) => p.familie.id);
  b = trage(b, "familie", "Kind", { vorname: "A", familieId: paul });
  b = trage(b, "familie", "Kind", { vorname: "B" });
  b = trage(b, "familie", "Kind", { vorname: "C", familieId: "" });
  const kinder = Object.fromEntries(familienVon(b, jetzt(b)).map((f) => [partnerIn(b, f, jetzt(b))?.vorname ?? "?", kinderVon(b, f).map((k) => k.vorname)]));
  expect(kinder).toEqual({ Paul: ["A"], Max: ["B"], "?": ["C"] });
  expect(max).toBeDefined();
});

test("der vorgeschlagene Nachname allein gilt nicht als Eingabe", () => {
  expect([begonnen({}), begonnen({ geschlecht: "w" }), begonnen({ vorname: " " }), begonnen({ geburt: "1935" })]).toEqual([false, false, false, true]);
  expect([hatNamen({ nachname: "Muster" }, {}), hatNamen({ nachname: "Muster" }, { nachname: "" })]).toEqual([true, false]);
});
