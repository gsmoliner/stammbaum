import { expect, test } from "vitest";
import { leseDatum } from "@/model/datum";
import { familysearchLink } from "@/model/familysearch";
import type { Ereignis, Person } from "@/model/typen";

const wann = (art: Ereignis["art"], datum: string): Ereignis => ({ id: `${art}${datum}`, art, datum: leseDatum(datum) });
const person = (mehr: Partial<Person>): Person => ({
  id: "p", rev: 1, geaendert: "", geaendertVon: "", vorname: "Josef", nachname: "Muster", geschlecht: "m",
  ereignisse: [wann("geburt", "14.3.1822"), wann("tod", "1890")], medienIds: [], familienIds: [], ...mehr,
});
const angaben = (mehr: Partial<Person>) => Object.fromEntries(new URL(familysearchLink(person(mehr))!).searchParams);
const ort = { "q.anyPlace": "Kärnten, Österreich" };

test("Hinaus gehen nur Vorname, Geburtsname, Zeitraum und Kärnten", () => {
  const link = familysearchLink(person({ vulgoname: "Hofbauer", notiz: "geheim", vertraulich: "geheim" }))!;
  expect(link).toMatch(/^https:\/\/www\.familysearch\.org\/de\/search\/record\/results\?/);
  expect(link).not.toMatch(/Hofbauer|geheim/);
  expect(angaben({ vulgoname: "Hofbauer" })).toEqual({ "q.givenName": "Josef", "q.surname": "Muster", "q.birthLikeDate.from": "1820", "q.birthLikeDate.to": "1824", ...ort });
  expect(angaben({ vorname: "Anna Maria", nachname: "Muster vlg. Hofbauer", weitereNamen: ["geb. Beispiel & Söhne"] })).toMatchObject({ "q.givenName": "Anna", "q.surname": "Beispiel & Söhne" });
});

test("Unscharfe Daten suchen weiter, ohne Geburt zählt der Tod, ohne Datum kein Zeitraum", () => {
  const jahre = (...ereignisse: Ereignis[]) => Object.fromEntries(Object.entries(angaben({ ereignisse })).filter(([feld]) => feld.includes("Date")));
  expect(jahre(wann("geburt", "um 1850"))).toEqual({ "q.birthLikeDate.from": "1845", "q.birthLikeDate.to": "1855" });
  expect(jahre(wann("geburt", "vor 1750"))).toEqual({ "q.birthLikeDate.from": "1730", "q.birthLikeDate.to": "1750" });
  expect(jahre(wann("geburt", "nach 1750"))).toEqual({ "q.birthLikeDate.from": "1750", "q.birthLikeDate.to": "1770" });
  expect(jahre(wann("taufe", "1822"))).toEqual({ "q.birthLikeDate.from": "1820", "q.birthLikeDate.to": "1824" });
  expect(jahre(wann("tod", "1890"))).toEqual({ "q.deathLikeDate.from": "1888", "q.deathLikeDate.to": "1892" });
  expect(jahre(wann("tod", "im Krieg"))).toEqual({});
});

test("Ohne Namen gibt es keine Suche", () => {
  expect(familysearchLink(person({ vorname: "", nachname: "?" }))).toBeUndefined();
  expect(angaben({ vorname: "", ereignisse: [] })).toEqual({ "q.surname": "Muster", ...ort });
});
