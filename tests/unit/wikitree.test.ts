import { afterEach, expect, test, vi } from "vitest";
import { onRequest } from "../../functions/api/wikitree/[[weg]]";
import { leseDatum } from "@/model/datum";
import { passtSo } from "@/model/luecken";
import type { Ereignis, Person, Stammbaum } from "@/model/typen";
import { alsFelder, ausFeldern, bewerte, merkeLink, ordne, schluesselFuer, schonDa, suchangaben, zeigeWikidatum, type WikiPerson } from "@/model/wikitree";
import { baum as muster } from "./muster";

afterEach(() => vi.unstubAllGlobals());

const wann = (art: Ereignis["art"], datum: string, ort?: string): Ereignis => ({ id: `${art}${datum}`, art, datum: leseDatum(datum), ...(ort && { ort }) });
const person = (mehr: Partial<Person>): Person => ({
  id: "p", rev: 1, geaendert: "", geaendertVon: "", vorname: "Josef", nachname: "Muster vlg. Hofbauer", geschlecht: "m",
  ereignisse: [wann("geburt", "14.3.1822", "Musterdorf - Probstadt, Österreich"), wann("tod", "1890")], medienIds: [], familienIds: [], ...mehr,
});
const wiki = (mehr: Partial<WikiPerson> = {}): WikiPerson => ({
  id: 1, seite: "Muster-1", vorname: "Joseph", nachname: "Muster", spaeter: "Muster", geschlecht: "m", geburt: "1822-03-14", tod: "", geburtsort: "Musterdorf, Kaisertum Österreich", sterbeort: "", ...mehr,
});

test("Vorgeschlagen wird nur das Nötigste, ohne Hofnamen", () => {
  expect(suchangaben(person({}))).toEqual({ vorname: "Josef", nachname: "Muster", geburt: 1822, spielraum: 2 });
  expect(suchangaben(person({ vorname: "Anna Maria", weitereNamen: ["geb. Beispiel"], ereignisse: [wann("tod", "um 1850")] }))).toEqual({ vorname: "Anna", nachname: "Beispiel", tod: 1850, spielraum: 5 });
  expect(suchangaben(person({ ereignisse: [wann("taufe", "1822")] }))).toMatchObject({ geburt: 1822 });
  expect(suchangaben(person({ ereignisse: [wann("tod", "im Krieg")] }))).toEqual({ vorname: "Josef", nachname: "Muster", spielraum: 5 });
});

test("Eigene Angaben: hinaus geht genau, was in den Feldern steht; ein Name genügt", () => {
  const vorschlag = suchangaben(person({}));
  const felder = alsFelder(vorschlag);
  expect(felder).toEqual({ vorname: "Josef", nachname: "Muster", geburt: "1822", tod: "", ort: "" });
  expect(ausFeldern(felder, vorschlag)).toEqual(vorschlag);
  // Ein selbst geändertes Jahr darf weiter danebenliegen als ein genaues Datum.
  expect(ausFeldern({ ...felder, geburt: " 1825 ", ort: " Musterdorf " }, vorschlag)).toEqual({ vorname: "Josef", nachname: "Muster", geburt: 1825, ort: "Musterdorf", spielraum: 5 });
  expect(ausFeldern({ ...alsFelder(), nachname: "Muster" })).toEqual({ vorname: "", nachname: "Muster", spielraum: 5 });
  expect(ausFeldern({ ...alsFelder(), ort: "Musterdorf", geburt: "1822" })).toMatch(/Vornamen oder Nachnamen/);
  expect(ausFeldern({ ...felder, tod: "um 1890" })).toMatch(/vier Ziffern/);
});

test("Name und Daten müssen zusammenpassen, ein gleiches Datum allein zählt nicht", () => {
  const p = person({});
  expect(bewerte(p, wiki())).toEqual({ punkte: 6, passt: ["Geburtstag", "Geburtsort"], abweichend: [], aehnlich: [["Josef", "Joseph"]] });
  expect(bewerte(p, wiki({ vorname: "Josef Anton" }))!.aehnlich).toEqual([]);
  // Gleicher Tag und Ort, anderer Name.
  expect(bewerte(p, wiki({ nachname: "Beispiel", spaeter: "Beispiel" }))).toBeUndefined();
  expect(bewerte(p, wiki({ vorname: "Franz" }))).toBeUndefined();
  expect(bewerte(p, wiki({ geschlecht: "w" }))).toBeUndefined();
  expect(bewerte(p, wiki({ geburt: "1830-01-01" }))).toBeUndefined();
  expect(bewerte(p, wiki({ tod: "1840-00-00" }))).toBeUndefined();
  expect(bewerte(p, wiki({ geburt: "1822-09-01", geburtsort: "" }))).toMatchObject({ punkte: 2, passt: [], abweichend: ["Geburtstag 6 Monate anders"] });
  // Gleiches Land ist kein gleicher Ort.
  expect(bewerte(p, wiki({ geburt: "1822-00-00", geburtsort: "Wien, Österreich" }))).toMatchObject({ punkte: 2, passt: ["Geburtsjahr"], abweichend: ["anderer Geburtsort"] });
});

test("Der Geburtsname zählt nur gegen den Geburtsnamen, der spätere nur gegen einen eingetragenen Ehenamen", () => {
  const anna = person({ vorname: "Katharina", nachname: "Muster", geschlecht: "w" });
  const dort = wiki({ vorname: "Katharina", nachname: "Beispiel", spaeter: "Muster", geschlecht: "w" });
  expect(bewerte(anna, dort)).toBeUndefined();
  expect(bewerte(anna, { ...dort, spaeter: "Musser" })).toBeUndefined();
  expect(bewerte({ ...anna, nachname: "Probst", weitereNamen: ["verh. Muster"] }, dort)).toMatchObject({ punkte: 6, aehnlich: [] });
  expect(bewerte({ ...anna, nachname: "Probst", namen: [{ id: "n", name: "Muster", anlass: "heirat" }] }, dort)).toMatchObject({ punkte: 6, aehnlich: [] });
  expect(bewerte({ ...anna, nachname: "Probst", namen: [{ id: "n", name: "Muster", anlass: "schreibweise" }] }, dort)).toBeUndefined();
  expect(bewerte({ ...anna, weitereNamen: ["geb. Beispiel"] }, dort)).toMatchObject({ punkte: 6, aehnlich: [] });
  expect(bewerte(anna, { ...dort, nachname: "Musster" })!.aehnlich).toEqual([["Muster", "Musster"]]);
});

test("Abweichende Tage und Orte blenden nichts aus, sie werden genannt und reihen weiter unten ein", () => {
  const p = person({ ereignisse: [wann("geburt", "14.3.1822", "Musterdorf"), wann("tod", "9.4.1890")] });
  const weit = wiki({ id: 5, vorname: "Josef", tod: "1890-01-08", geburtsort: "Fernstadt", sterbeort: "Fernstadt" });
  expect(bewerte(p, weit)).toEqual({ punkte: 6, passt: ["Geburtstag"], abweichend: ["anderer Geburtsort", "Sterbetag 3 Monate anders"], aehnlich: [] });
  expect(bewerte(p, { ...weit, geburt: "1822-03-15" })!.abweichend[0]).toBe("Geburtstag 1 Tag anders");
  expect(bewerte(p, { ...weit, geburt: "1824-01-01" })!.abweichend[0]).toBe("Geburtstag 2 Jahre anders");
  const nah = { ...weit, id: 6, tod: "1890-04-12", geburtsort: "Musterdorf" };
  expect(ordne({ ...muster, personen: { p } }, p, [weit, nah]).treffer.map((t) => t.wer.id)).toEqual([6, 5]);
});

test("Reihenfolge, Abgelehnte und Gleichnamige", () => {
  const p = person({});
  const stand: Stammbaum = { ...muster, personen: { p } };
  const funde = [wiki({ id: 1, geburt: "1821-00-00" }), wiki({ id: 2 }), wiki({ id: 3, geburt: "1822-00-00", geburtsort: "" }), wiki({ id: 4, vorname: "Franz" })];
  expect(ordne(stand, p, funde)).toMatchObject({ treffer: [{ wer: { id: 2 } }, { wer: { id: 1 } }], rest: [{ id: 3 }, { id: 4 }], abgelehnt: 0 });
  expect(ordne(passtSo(stand, schluesselFuer("p", 2), "z"), p, funde)).toMatchObject({ treffer: [{ wer: { id: 1 } }], abgelehnt: 1 });
});

test("In den Stammbaum kommt nur der Link, einmal und vertraulich", () => {
  const stand: Stammbaum = { ...muster, personen: { p: person({ vertraulich: "Schon da" }) } };
  const wer = { von: "test", zeit: "2026-12-24T12:00:00Z" };
  const neu = merkeLink(stand, "p", wiki(), wer);
  expect(neu.personen.p).toEqual({ ...stand.personen.p, rev: 2, geaendert: wer.zeit, geaendertVon: "test", vertraulich: "Schon da\nWikiTree, noch zu prüfen: https://www.wikitree.com/wiki/Muster-1" });
  expect(merkeLink(neu, "p", wiki(), wer)).toBe(neu);
});

test("Erkennt Verwandte, die schon eingetragen sind", () => {
  const p = muster.personen.p_friedrich!;
  const vater = muster.familien[p.elternFamilieId!]!.partner1Id!;
  const v = muster.personen[vater]!;
  expect(schonDa(muster, p, "eltern", wiki({ vorname: v.vorname, nachname: v.nachname, geburt: "" }))?.id).toBe(vater);
  expect(schonDa(muster, p, "eltern", wiki({ vorname: v.vorname, nachname: v.nachname, geburt: "1500-00-00" }))).toBeUndefined();
  expect(schonDa(muster, p, "kinder", wiki({ vorname: v.vorname, nachname: v.nachname, geburt: "" }))).toBeUndefined();
  expect([zeigeWikidatum("1822-03-14"), zeigeWikidatum("1822-00-00"), zeigeWikidatum("")]).toEqual(["14. März 1822", "1822", ""]);
});

const rufe = (weg: string, frage: unknown, { methode = "POST", von = "https://x.example" } = {}) =>
  onRequest({ request: new Request(`https://x.example/api/wikitree/${weg}`, { method: methode, headers: { Origin: von }, ...(methode === "POST" && { body: JSON.stringify(frage) }) }) });
const frage = { vorname: "Josef", nachname: "Muster", geburt: 1822, spielraum: 2 };
const roh = { Id: 7, Name: "Muster-7", FirstName: "Josef", LastNameAtBirth: "Muster", LastNameCurrent: "Muster", Gender: "Male", IsLiving: 0, BirthDate: "1822-03-14", DeathDate: "0000-00-00", BirthLocation: "Musterdorf", DeathLocation: "", bio: "geht niemanden etwas an" };

test("Umweg zu WikiTree: nur für die eigene Seite, nur Bekanntes hinaus, nur Verstorbene herein", async () => {
  const hinaus: { url: string; angaben: Record<string, string> }[] = [];
  let antwort: unknown = [{ status: 0, matches: [roh, { ...roh, Id: 8, IsLiving: 1 }, { Id: 9 }, null] }];
  vi.stubGlobal("fetch", async (url: string, init: { body: URLSearchParams }) => {
    hinaus.push({ url, angaben: Object.fromEntries(init.body) });
    return new Response(typeof antwort === "string" ? antwort : JSON.stringify(antwort));
  });
  const gut = await rufe("suche", { ...frage, notiz: "geheim" });
  expect(gut.headers.get("X-WikiTree")).toBe("1");
  expect(gut.headers.get("Cache-Control")).toBe("no-store");
  expect(await gut.json()).toEqual({ treffer: [{ id: 7, seite: "Muster-7", vorname: "Josef", nachname: "Muster", spaeter: "Muster", geschlecht: "m", geburt: "1822-03-14", tod: "", geburtsort: "Musterdorf", sterbeort: "" }] });
  expect(hinaus).toHaveLength(1);
  expect(hinaus[0]!.url).not.toContain("Muster");
  expect(hinaus[0]!.angaben).toMatchObject({ action: "searchPerson", FirstName: "Josef", LastName: "Muster", BirthDate: "1822", dateSpread: "2" });
  expect(JSON.stringify(hinaus)).not.toContain("geheim");
  await rufe("suche", { nachname: "Muster", ort: "Musterdorf" });
  expect(hinaus[1]!.angaben).toMatchObject({ LastName: "Muster", BirthLocation: "Musterdorf" });
  expect(Object.keys(hinaus[1]!.angaben).filter((k) => /First|Date|date/.test(k))).toEqual([]);

  antwort = [{ status: 0, items: [{ person: { ...roh, Parents: { 1: { ...roh, Id: 1 }, 2: { ...roh, Id: 2, IsLiving: 1 } }, Siblings: [], Spouses: {}, Children: { 3: { ...roh, Id: 3 } } } }] }];
  const nah = (await (await rufe("verwandte", { id: 7 })).json()) as Record<string, WikiPerson[]>;
  expect(Object.fromEntries(Object.entries(nah).map(([k, v]) => [k, v.map((w) => w.id)]))).toEqual({ eltern: [1], geschwister: [], partner: [], kinder: [3] });

  const status = async (r: Promise<Response>) => (await r).status;
  hinaus.length = 0;
  expect(await status(rufe("suche", frage, { von: "https://fremd.example" }))).toBe(403);
  expect(await status(rufe("suche", frage, { methode: "GET" }))).toBe(405);
  expect(await status(rufe("suche", { ort: "Musterdorf", geburt: 1822 }))).toBe(400);
  expect(await status(rufe("verwandte", { id: "7 oder 8" }))).toBe(400);
  expect(await status(rufe("anderes", {}))).toBe(404);
  expect(await status(rufe("suche", { ...frage, x: "x".repeat(3000) }))).toBe(413);
  expect(hinaus).toHaveLength(0);

  antwort = "<html>Fehler</html>";
  expect(await status(rufe("suche", frage))).toBe(502);
  antwort = [{ status: "Limit exceeded." }];
  expect(await status(rufe("suche", frage))).toBe(429);
});
