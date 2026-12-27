import { expect, test } from "vitest";
import { leseDatum } from "@/model/datum";
import { familysearchLink, mitgesuchte } from "@/model/familysearch";
import type { Ereignis, Person, Stammbaum } from "@/model/typen";
import { baum as muster } from "./muster";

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

test("Eltern und Ehepartner: Geburtsnamen, nie jemand, der noch leben könnte", () => {
  const wer = (id: string, mehr: Partial<Person>) => person({ id, ereignisse: [], ...mehr });
  const stand = (p: Person, eltern: Person[], partner: Person[], heirat?: string): Stammbaum => ({
    ...muster,
    personen: Object.fromEntries([p, ...eltern, ...partner].map((x) => [x.id, x])),
    familien: Object.fromEntries([
      ["e", { id: "e", rev: 1, geaendert: "", geaendertVon: "", partner1Id: eltern[0]?.id, partner2Id: eltern[1]?.id, kinderIds: [p.id], ereignisse: [], medienIds: [] }],
      ...partner.map((x) => [x.id, { id: x.id, rev: 1, geaendert: "", geaendertVon: "", partner1Id: p.id, partner2Id: x.id, kinderIds: [], ereignisse: heirat ? [wann("heirat", heirat)] : [], medienIds: [] }]),
    ]),
  });
  const alt = person({ elternFamilieId: "e", familienIds: ["w1", "w2"] });
  const [vater, mutter] = [wer("v", { vorname: "Kaspar Anton", vulgoname: "Hofbauer" }), wer("m", { vorname: "Ursula", geschlecht: "w", weitereNamen: ["geb. Probst"] })];
  const [frau1, frau2] = [wer("w1", { vorname: "Anna", nachname: "Beispiel", geschlecht: "w" }), wer("w2", { vorname: "Eva", nachname: "Modell", geschlecht: "w" })];

  // Ohne eigene Daten: Wer 1822 ein Kind hatte oder 1890 verwitwet war, lebt nicht mehr.
  const mit = mitgesuchte(stand(alt, [vater, mutter], [frau1, frau2]), alt, 2026);
  expect(mit).toEqual({ vater: { vorname: "Kaspar", nachname: "Muster" }, mutter: { vorname: "Ursula", nachname: "Probst" }, partner: { vorname: "Anna", nachname: "Beispiel" } });
  expect(Object.fromEntries(new URL(familysearchLink(alt, mit)!).searchParams)).toMatchObject({
    "q.fatherGivenName": "Kaspar", "q.fatherSurname": "Muster", "q.motherGivenName": "Ursula", "q.motherSurname": "Probst", "q.spouseGivenName": "Anna", "q.spouseSurname": "Beispiel",
  });
  expect(familysearchLink(alt)).not.toMatch(/father|mother|spouse/);

  // Gleicher Nachname wie der Mann: wohl der Ehename, also nur der Vorname.
  expect(mitgesuchte(stand(alt, [vater, { ...mutter, weitereNamen: [] }], [{ ...frau1, nachname: "Muster" }]), alt, 2026)).toMatchObject({ mutter: { vorname: "Ursula", nachname: "" }, partner: { vorname: "Anna", nachname: "" } });

  const witwe = { ...alt, geschlecht: "w" as const };
  expect(mitgesuchte(stand(witwe, [], [wer("w1", { vorname: "Franz" })]), witwe, 2026)).toEqual({ partner: { vorname: "Franz", nachname: "Muster" } });

  const jung = person({ ...alt, ereignisse: [wann("geburt", "1950"), wann("tod", "2010")] });
  expect(mitgesuchte(stand(jung, [vater, mutter], [frau1], "1975"), jung, 2026)).toEqual({});
  const tot = [wann("tod", "2001")];
  expect(mitgesuchte(stand(jung, [vater, { ...mutter, ereignisse: tot }], [frau1, { ...frau2, ereignisse: tot }]), jung, 2026)).toEqual({ mutter: { vorname: "Ursula", nachname: "Probst" }, partner: { vorname: "Eva", nachname: "Modell" } });
  // „nach 1822“ sagt nicht, wie lange danach.
  const offen = person({ ...alt, ereignisse: [wann("geburt", "nach 1822"), wann("tod", "2010")] });
  expect(mitgesuchte(stand(offen, [vater, mutter], []), offen, 2026)).toEqual({});
});
