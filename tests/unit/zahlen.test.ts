import { expect, test } from "vitest";
import { sterbealter } from "@/model/abfragen";
import { leseDatum } from "@/model/datum";
import { fotowand } from "@/model/fotowand";
import { leererStammbaum } from "@/model/leer";
import type { Ereignis, Familie, Geschlecht, Medium, Person, Stammbaum } from "@/model/typen";
import {
  aeltesteLebende, alterBeiHochzeit, alterJeJahrhundert, geburtstageJeMonat, groessteGeschwisterscharen, haeufigsteGeburtsorte, haeufigsteGeburtstage,
  haeufigsteNachnamen, haeufigsteVornamen, laengsteEhen, laengsteLeben, meisteNachkommen, rekorde,
} from "@/model/zahlen";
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

/** Verknüpft auch die Personen mit der Familie. */
function mitFamilien(b: Stammbaum, ...familien: { id: string; paar: [string, string?]; kinder?: string[]; heirat?: string; geschieden?: true }[]): Stammbaum {
  for (const { id, paar, kinder = [], heirat, geschieden } of familien) {
    const ereignisse: Ereignis[] = [];
    if (heirat) ereignisse.push({ id: "h", art: "heirat", datum: leseDatum(heirat) });
    if (geschieden) ereignisse.push({ id: "s", art: "scheidung" });
    b.familien[id] = { ...basis, id, partner1Id: paar[0], partner2Id: paar[1], kinderIds: kinder, ereignisse } satisfies Familie;
    for (const p of paar) if (p) b.personen[p]!.familienIds.push(id);
    for (const k of kinder) b.personen[k]!.elternFamilieId = id;
  }
  return b;
}
const frau = { geschlecht: "w" as const };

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

test("Längste Ehen: bis zum ersten Todesfall, sonst bis heute; ohne Geschiedene und ohne unbekanntes Ende", () => {
  const b = mitFamilien(
    aus(person("a", "A", "1900", "1.6.1980"), person("b", "B", "1900", "1.6.1990"), person("c", "C", "1950"), person("d", "D", "1950"), person("e", "E", "1900", "1990"), person("f", "F", "1800"), person("g", "G", "1950"), person("h", "H", "1950")),
    { id: "tot", paar: ["a", "b"], heirat: "1.5.1920" }, { id: "lebend", paar: ["c", "d"], heirat: "1.5.1976" },
    // Von F ist kein Todestag bekannt, tot ist F trotzdem.
    { id: "offen", paar: ["e", "f"], heirat: "1.5.1910" }, { id: "aus", paar: ["g", "h"], heirat: "1.5.1970", geschieden: true }, { id: "allein", paar: ["c"], heirat: "1.5.1970" },
  );
  expect(laengsteEhen(b, heute).map((e) => [e.familie.id, e.jahre, e.besteht])).toEqual([["tot", 60, false], ["lebend", 50, true]]);
});

test("Alter bei der Hochzeit: je Zeit und Geschlecht, erst ab drei, ohne Tippfehler", () => {
  const personen = [20, 22, 24, 3].flatMap((alter, i) => [person(`f${i}`, "F", `1.1.${1960 - alter}`, undefined, frau), person(`m${i}`, "M", i < 2 ? "1.1.1930" : undefined)]);
  const b = mitFamilien(aus(...personen), ...[0, 1, 2, 3].map((i) => ({ id: `x${i}`, paar: [`f${i}`, `m${i}`] as [string, string], heirat: "1.6.1960" })));
  expect(alterBeiHochzeit(b)).toEqual([{ zeit: "1950 bis 1999", frauen: 22, maenner: undefined, anzahl: 3 }]);
});

test("Meiste Nachkommen: Paare gemeinsam, je Linie nur, wer am weitesten vorn ist", () => {
  const b = mitFamilien(aus(...["opa", "oma", "sohn", "frau", "e1", "e2", "e3", "x", "y1", "y2", "y3"].map((id) => person(id, id))),
    { id: "1", paar: ["opa", "oma"], kinder: ["sohn"] }, { id: "2", paar: ["sohn", "frau"], kinder: ["e1", "e2", "e3"] }, { id: "3", paar: ["x"], kinder: ["y1", "y2", "y3"] });
  // „frau“ stammt nicht von Opa ab, ihre Kinder zählen aber schon bei ihm.
  expect(meisteNachkommen(b).map((n) => [n.personen.map((p) => p.id), n.anzahl])).toEqual([[["oma", "opa"], 4], [["x"], 3]]);
});

test("Nachnamen und Geburtsorte: ohne Platzhalter, Orte ohne Hausnummer und Land", () => {
  const b = aus(...["Muster", "Muster", "Mustér", "Unbekannt", "Unbekannt", "Unbek.", "?", "?", ""].map((nachname, i) => person(`p${i}`, "A", "1900", undefined, { nachname })));
  ["Musterdorf 7", "Musterdorf, Land/Staat", "Musterdorf 12a, Land", "Probstadt", "unbekannt", "unbekannt", "?", "?"].forEach((ort, i) => (b.personen[`p${i}`]!.ereignisse[0]!.ort = ort));
  expect(haeufigsteNachnamen(b)).toEqual([{ name: "Muster", anzahl: 2 }]);
  expect(haeufigsteGeburtsorte(b)).toEqual([{ name: "Musterdorf", anzahl: 3 }]);
});

test("Geburtstage: nur genaue zählen; ein Tag sticht nur hervor, wenn er mehrfach vorkommt", () => {
  const b = aus(person("a", "A", "31.1.1900"), person("b", "B", "31.1.1950"), person("c", "C", "März 1900"), person("d", "D", "1900"), person("e", "E", "2.3.1900"));
  expect(geburtstageJeMonat(b)).toEqual([2, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  expect(haeufigsteGeburtstage(b).map((x) => [x.t, x.m, x.personen.length])).toEqual([[31, 1, 2]]);
  expect(haeufigsteGeburtstage(aus(person("a", "A", "1.1.1900"), person("b", "B", "2.1.1900")))).toEqual([]);
  expect(geburtstageJeMonat(aus(person("a", "A", "1.1.1900")))).toEqual([]);
});

test("Kleine Rekorde: Altersunterschied, ältester Vater, Zwillinge; Unmögliches zählt nicht", () => {
  const b = mitFamilien(
    aus(person("v", "V", "1.1.1850"), person("m", "M", "1.1.1875", undefined, frau), person("z1", "Z1", "1.2.1905"), person("z2", "Z2", "1.2.1905"), person("k", "K", "1.2.1900"),
      person("alt", "Alt", "1.1.1700"), person("jung", "Jung", "1.1.1800", undefined, frau), person("n", "N", "1.1.1820"), person("j1", "J1", "1910"), person("j2", "J2", "1910")),
    { id: "1", paar: ["m", "v"], kinder: ["k", "z1", "z2", "j1", "j2"] }, { id: "2", paar: ["alt", "jung"], kinder: ["n"] },
  );
  const r = rekorde(b);
  expect([r.altersunterschied?.familie.id, r.altersunterschied?.jahre]).toEqual(["1", 25]);
  expect([r.vater?.person.id, r.vater?.jahre, r.vater?.ungefaehr]).toEqual(["v", 60, true]);
  expect(r.mehrlinge.map((m) => m.map((p) => p.id))).toEqual([["z1", "z2"]]);
});
