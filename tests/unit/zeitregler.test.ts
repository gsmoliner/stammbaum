import { expect, test } from "vitest";
import { leseDatum } from "@/model/datum";
import { leererStammbaum } from "@/model/leer";
import type { Ereignis, EreignisArt, Person, Stammbaum } from "@/model/typen";
import { jahresbild, lebenslaeufe, zeitraum } from "@/model/zeitregler";

const basis = { rev: 1, geaendert: "", geaendertVon: "" };
const e = (art: EreignisArt, datum?: string, ort?: string): Ereignis => ({ id: `${art}${datum}`, art, datum: datum ? leseDatum(datum) : undefined, ort });
const person = (id: string, ereignisse: Ereignis[], mehr: Partial<Person> = {}): Person => ({ ...basis, id, vorname: id, nachname: "Muster", geschlecht: "u", ereignisse, medienIds: [], familienIds: [], ...mehr });
const mit = (...personen: Person[]): Stammbaum => ({ ...leererStammbaum("x", ""), personen: Object.fromEntries(personen.map((p) => [p.id, p])) });
const spanne = (...ereignisse: Ereignis[]) => {
  const [l] = lebenslaeufe(mit(person("a", ereignisse)), 2026);
  return l && [l.von, l.bis];
};

test("Zeitraum: nur was sicher ist", () => {
  expect(spanne(e("geburt", "1850"), e("tod", "1910"))).toEqual([1850, 1910]);
  expect(spanne(e("geburt", "zwischen 1850 und 1855"), e("tod", "zwischen 1900 und 1910"))).toEqual([1855, 1900]);
  // Ohne Sterbejahr nur bis zum letzten bekannten Ereignis, außer jemand lebt vielleicht noch.
  expect(spanne(e("geburt", "1850"))).toEqual([1850, 1850]);
  expect(spanne(e("geburt", "1850"), e("firmung", "1864"), e("tod"))).toEqual([1850, 1864]);
  expect(spanne(e("geburt", "1980"))).toEqual([1980, 2026]);
  expect(spanne(e("geburt", "vor 1750"), e("tod", "nach 1790"))).toEqual([1750, 1790]);
  expect(spanne(e("geburt", "nach 1750"))).toBeUndefined();
  expect(spanne(e("wohnort", undefined, "Musterdorf"))).toBeUndefined();
});

test("Zeitraum: die Geburt eines Kindes belegt die Mutter, nicht den Vater", () => {
  const baum: Stammbaum = {
    ...mit(
      person("sie", [e("geburt", "1850")], { geschlecht: "w", familienIds: ["f"] }),
      person("er", [e("geburt", "1848")], { geschlecht: "m", familienIds: ["f"] }),
      person("kind", [e("geburt", "1880")], { elternFamilieId: "f" }),
    ),
    familien: { f: { ...basis, id: "f", partner1Id: "er", partner2Id: "sie", kinderIds: ["kind"], ereignisse: [e("heirat", "1875", "Oberprob")] } },
  };
  const bis = Object.fromEntries(lebenslaeufe(baum, 2026).map((l) => [l.person.id, l.bis]));
  expect(bis).toEqual({ sie: 1880, er: 1875, kind: 1880 });
  expect(zeitraum(lebenslaeufe(baum, 2026))).toEqual([1848, 1880]);
});

test("Jahresbild: letzter bis dahin bekannter Ort; ohne Jahr zählt er nicht", () => {
  const baum = mit(
    person("a", [e("geburt", "1850", "Musterdorf"), e("wohnort", "1880", "Oberprob"), e("wohnort", undefined, "Hinterskizz"), e("tod", "1910", "Neustadt")]),
    person("b", [e("geburt", "1860"), e("tod", "1900")]),
  );
  const laeufe = lebenslaeufe(baum, 2026);
  const am = (j: number) => {
    const { orte, ohneOrt, anzahl } = jahresbild(baum, laeufe, j);
    return [orte.map((o) => o.name).join(), ohneOrt.map((p) => p.id).join(), anzahl];
  };
  expect(am(1849)).toEqual(["", "", 0]);
  expect(am(1870)).toEqual(["Musterdorf", "b", 2]);
  expect(am(1890)).toEqual(["Oberprob", "b", 2]);
  expect(am(1910)).toEqual(["Neustadt", "", 1]);
});
