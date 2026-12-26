import { expect, test } from "vitest";
import { sterbealter } from "@/model/abfragen";
import { leseDatum } from "@/model/datum";
import { fotowand } from "@/model/fotowand";
import { leererStammbaum } from "@/model/leer";
import type { Ereignis, Geschlecht, Medium, Person, Stammbaum } from "@/model/typen";
import { aeltesteLebende, alterJeJahrhundert, groessteGeschwisterscharen, haeufigsteVornamen, laengsteLeben } from "@/model/zahlen";
import { baum } from "./muster";

const basis = { rev: 1, geaendert: "", geaendertVon: "" };
const heute = leseDatum("26.12.2026")!;

function person(id: string, vorname: string, von?: string, bis?: string, mehr: Partial<Person> & { alter?: string } = {}): Person {
  const { alter, ...rest } = mehr;
  const ereignisse: Ereignis[] = [];
  if (von) ereignisse.push({ id: "g", art: "geburt", datum: leseDatum(von) });
  if (bis || alter) ereignisse.push({ id: "t", art: "tod", datum: leseDatum(bis ?? ""), alter });
  return { ...basis, id, vorname, nachname: "Muster", geschlecht: "m" as Geschlecht, medienIds: [], familienIds: [], ereignisse, ...rest };
}
const aus = (...personen: Person[]): Stammbaum => ({ ...leererStammbaum("x", ""), personen: Object.fromEntries(personen.map((p) => [p.id, p])) });

test("Älteste Lebende: ohne Verstorbene und ohne Unmögliches", () => {
  const b = aus(person("a", "A", "1.1.1930"), person("b", "B", "31.12.1930"), person("c", "C", "1900"), person("d", "D", "1920", "2000"), person("e", "E", "um 1925"), person("f", "F"));
  expect(aeltesteLebende(b, heute).map((x) => [x.person.id, x.jahre, x.ungefaehr])).toEqual([["e", 101, true], ["a", 96, false], ["b", 95, false]]);
});

test("Längste Leben: ein gespeichertes Alter gilt vor der Schätzung, Tippfehler über 110 zählen nicht", () => {
  const b = aus(person("a", "A", "1800", "1890", { alter: "89y" }), person("b", "B", "1700", "1890"), person("c", "C", "1.1.1800", "1.1.1888"));
  expect(sterbealter(b.personen.a!)).toEqual({ jahre: 89, ungefaehr: false });
  expect(laengsteLeben(b).map((x) => [x.person.id, x.jahre])).toEqual([["a", 89], ["c", 88]]);
});

test("Vornamen: nur der erste zählt, Platzhalter und Einzelne nicht", () => {
  const b = aus(...["Johann Georg", "Johann", "Johann (Hans)", "Anna-Maria", "Anna-Maria", "Karl", "N. N.", "N. N.", "?", "?", "Unbekannt", "unbekannt", ""].map((v, i) => person(`p${i}`, v)));
  expect(haeufigsteVornamen(b, "m")).toEqual([{ name: "Johann", anzahl: 3 }, { name: "Anna-Maria", anzahl: 2 }]);
  expect(haeufigsteVornamen(b, "w")).toEqual([]);
});

test("Alter je Jahrhundert: nach dem Todesjahr, 1900 gehört noch zum 19., erst ab drei Personen", () => {
  const b = aus(person("a", "A", "1.1.1840", "1.2.1900"), person("b", "B", "1.1.1830", "1.2.1880"), person("c", "C", "1.1.1850", "1.2.1851"), person("d", "D", "1.1.1850", "1.2.1901"), person("e", "E", "1800", "vor 1870", { alter: "60" }));
  expect(alterJeJahrhundert(b)).toEqual([{ jahrhundert: 19, schnitt: 37, anzahl: 3 }]);
});

test("Geschwisterscharen in der Familie Muster", () => {
  expect(groessteGeschwisterscharen(baum).map((f) => [f.familie.id, f.kinder.length])).toEqual([["f_karl", 4], ["f_johann", 3]]);
});

test("Fotowand: Älteste zuerst, ohne Dokumente, dann Höfe, ohne Zuordnung am Schluss", () => {
  const medium = (id: string, mehr: Partial<Medium> = {}): Medium => ({ ...basis, id, dateiname: `${id}.jpg`, ...mehr });
  const b = {
    ...aus(person("jung", "Jung", "1950", undefined, { medienIds: ["m1", "m2"] }), person("alt", "Alt", "1850", undefined, { medienIds: ["m2"] }), person("ohne", "Ohne", undefined, undefined, { medienIds: ["m3"] })),
    hoefe: { h: { ...basis, id: "h", name: "Lindenhof", medienIds: ["h1", "m1"], besitzer: [] } },
    medien: { h1: medium("h1"), m0: medium("m0"), m1: medium("m1"), m2: medium("m2"), m3: medium("m3"), d: medium("d", { dokument: { art: "brief", format: "bild", groesse: 1 } }) },
  };
  expect(fotowand(b).map((f) => [f.medium.id, f.personen.map((p) => p.id), f.hof])).toEqual([["m2", ["alt", "jung"], undefined], ["m1", ["jung"], undefined], ["m3", ["ohne"], undefined], ["h1", [], "Lindenhof"], ["m0", [], undefined]]);
});
