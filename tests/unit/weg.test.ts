import { expect, test } from "vitest";
import { loeschePerson } from "@/model/bearbeiten";
import { geheWeiter, schritteHinaus, zurueckZiel, type Weg } from "@/stand/weg";
import { baum, urheber } from "./muster";

const leer: Weg = { halte: [], stelle: -1, spur: [] };
const besuche = (...pfade: string[]) =>
  pfade.reduce((weg, pfad, i) => geheWeiter(weg, { schluessel: `k${i}`, pfad }, "PUSH"), leer);

test("Zurück nennt das Ziel und folgt dem Verlauf", () => {
  let weg = besuche("/", "/person/p_maria", "/baum/p_friedrich", "/person/p_peter");
  expect(zurueckZiel(baum, weg)).toEqual({ text: "Zurück zum Stammbaum von Friedrich Muster", schritte: -1, pfad: "/baum/p_friedrich" });
  weg = geheWeiter(weg, weg.halte[1]!, "POP");
  expect(zurueckZiel(baum, weg)).toEqual({ text: "Zurück zur Startseite", schritte: -1, pfad: "/" });
  weg = geheWeiter(weg, { schluessel: "neu", pfad: "/personen" }, "PUSH");
  expect(weg.halte.map((h) => h.pfad)).toEqual(["/", "/person/p_maria", "/personen"]);
});

test("Formulare, gelöschte Personen und dieselbe Seite werden übersprungen", () => {
  const weg = besuche("/personen", "/person/p_maria", "/person/p_peter", "/person/p_peter/bearbeiten", "/person/p_peter");
  expect(zurueckZiel(baum, weg)?.schritte).toBe(-3);
  expect(zurueckZiel(loeschePerson(baum, "p_maria", urheber), weg)).toEqual({ text: "Zurück zu „Alle Personen“", schritte: -4, pfad: "/personen" });
  expect(zurueckZiel(baum, besuche("/"))).toBeUndefined();
});

test("aus einem Formular hinaus, auch wenn es zweimal im Verlauf steht", () => {
  const formular = "/person/p_peter/bearbeiten";
  expect(schritteHinaus(besuche("/", "/person/p_peter", formular))).toBe(-1);
  expect(schritteHinaus(besuche("/", "/person/p_peter", formular, `${formular}?abschnitt=leben`))).toBe(-2);
  expect(schritteHinaus(besuche(formular))).toBeUndefined();
});

test("die Spur behält ihre Reihenfolge und höchstens fünf Personen", () => {
  const ids = ["p_maria", "p_peter", "p_anna", "p_friedrich", "p_monika", "p_thomas"];
  const weg = besuche(...ids.map((id) => `/person/${id}`), "/baum/p_anna", "/baum/alle");
  expect(weg.spur).toEqual(ids.slice(1));
});
