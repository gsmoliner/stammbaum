import { expect, test } from "vitest";
import { istVerstorben, kastenzeile } from "@/model/abfragen";
import { leseDatum } from "@/model/datum";
import type { Ereignis, Person } from "@/model/typen";
import { letzterWohnort, nurOrt } from "@/model/wohnort";
import { baum } from "./muster";

const heute = leseDatum("24.12.2026")!;
const mit = (...ereignisse: Partial<Ereignis>[]): Person => ({
  ...Object.values(baum.personen)[0]!,
  lebt: undefined,
  ereignisse: ereignisse.map((e, i) => ({ id: `e${i}`, ...e }) as Ereignis),
});
const geburt = (text: string) => ({ art: "geburt" as const, datum: leseDatum(text) });
const tod = (text?: string, alter?: string) => ({ art: "tod" as const, datum: text ? leseDatum(text) : undefined, alter });

test("Kasten: Alter bei Lebenden, Todesjahr mit Alter bei Verstorbenen", () => {
  expect(kastenzeile(mit(geburt("3.5.1958")), heute)).toBe("* 1958 · 68 Jahre");
  expect(kastenzeile(mit(geburt("1958")), heute)).toBe("* 1958 · etwa 68 Jahre");
  expect(kastenzeile(mit(geburt("3.5.1923"), tod("1.6.1994")), heute)).toBe("* 1923 · † 1994, mit 71");
  expect(kastenzeile(mit(geburt("1923"), tod("1994")), heute)).toBe("* 1923 · † 1994, mit etwa 71");
  expect(kastenzeile(mit(tod("1994", "71 y")), heute)).toBe("† 1994, mit 71");
  expect(kastenzeile(mit(geburt("3.5.1923"), tod("1.6.1923")), heute)).toBe("* 1923 · † 1923, im 1. Jahr");
  expect(kastenzeile(mit(geburt("3.5.1923"), tod()), heute)).toBe("* 1923 · †");
  expect(kastenzeile(mit(geburt("1850")), heute)).toBe("* 1850 · Tod unbekannt");
  expect(kastenzeile(mit(), heute)).toBe("Daten unbekannt");
  expect(kastenzeile({ ...mit(geburt("1958")), lebt: true }, heute)).toBe("");
});

test("Gedämpft erscheint nur, wer sicher nicht mehr lebt", () => {
  expect(istVerstorben(mit(geburt("1850")))).toBe(true);
  expect(istVerstorben(mit(tod()))).toBe(true);
  expect(istVerstorben(mit())).toBe(false);
  expect(istVerstorben({ ...mit(), lebt: true })).toBe(false);
});

test.each([
  ["Beispielbach", "Beispielbach"],
  ["Beispielbach 9", "Beispielbach"],
  ["Beispielbach 19 / 25", "Beispielbach"],
  ["Beispielbach 7 vlg. Muster", "Beispielbach"],
  ["Oberdorf / Beispielbach", "Oberdorf / Beispielbach"],
  ["Lindenweg - Beispielbach", "Beispielbach"],
  ["Lindenstr.12\nBeispielbach", "Beispielbach"],
  ["Lindenstraße 3a\n9999 Beispielbach\nÖsterreich", "Beispielbach"],
  ["Beispielbach\nKärnten/Österreich", "Beispielbach"],
  ["Schweiz\nSchweiz", "Schweiz"],
  ["Lindenweg 5", undefined],
  ["", undefined],
  [undefined, undefined],
])("nur der Ort aus %j", (text, ort) => expect(nurOrt(text)).toBe(ort));

test("Wohnort: der jüngste mit Datum, sonst der zuletzt eingetragene", () => {
  const w = (ort: string, datum?: string) => ({ art: "wohnort" as const, ort, datum: datum ? leseDatum(datum) : undefined });
  expect(letzterWohnort(mit(w("A-Dorf", "1990"), w("B-Dorf", "1970"), w("C-Dorf")))).toBe("A-Dorf");
  expect(letzterWohnort(mit(w("A-Dorf"), w("B-Dorf")))).toBe("B-Dorf");
  expect(letzterWohnort(mit())).toBeUndefined();
});
