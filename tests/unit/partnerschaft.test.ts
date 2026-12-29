import { describe, expect, test } from "vitest";
import { exportiereGedcom } from "@/gedcom/export";
import { importiereGedcom } from "@/gedcom/import";
import { ereignis, partnerschaftenVon } from "@/model/abfragen";
import { auszug } from "@/model/auszug";
import { aendereFamilie, neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { fragenNachHeirat, selbstGetippt } from "@/model/ehename";
import { leererStammbaum } from "@/model/leer";
import { migriere } from "@/model/migration";
import { nameMitGeburtsname } from "@/model/namen";
import { aendertEtwas, ehenamenVon, fielenWeg, liesPartnerschaft, meldungZu, nurGeaenderteNamen, setzePartnerschaft, wahlenNachScheidung, zieheNachPaar, type Partnerschaft } from "@/model/partnerschaft";
import { fuehreZusammen } from "@/model/zusammenfuehren";
import type { Ereignis, Familie, Namensaenderung, Stammbaum } from "@/model/typen";

const wer = { von: "test", zeit: "2026-12-28T10:00:00Z" };
const hanna = neuePerson({ vorname: "Hanna", nachname: "Muster", geschlecht: "w" }, wer);
const paul = neuePerson({ vorname: "Paul", nachname: "Beispiel", geschlecht: "m" }, wer);
const paar = verknuepfe(speicherePerson(leererStammbaum("Test", wer.zeit), hanna, wer), hanna.id, paul, "partner", wer);
const familie = (b: Stammbaum) => Object.values(b.familien)[0]!;
const mit = (...ereignisse: Ereignis[]) => aendereFamilie(paar, familie(paar).id, { ereignisse, kinderIds: [], entfernt: [] }, wer);
const setze = (b: Stammbaum, neu: Partial<Partnerschaft>) => setzePartnerschaft(b, familie(b).id, { ...liesPartnerschaft(b, familie(b)), ...neu }, wer);
const arten = (b: Stammbaum) => familie(b).ereignisse.map((e) => e.art);

test("Heirat und Scheidung gelten auch ohne Datum und Ort", () => {
  expect(arten(setze(paar, { stand: "verheiratet" }))).toEqual(["heirat"]);
  const geschieden = setze(setze(paar, { stand: "verheiratet" }), { stand: "geschieden" });
  expect(arten(geschieden)).toEqual(["heirat", "scheidung"]);
  expect(liesPartnerschaft(geschieden, familie(geschieden)).stand).toBe("geschieden");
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
  const b = mit({ id: "h", art: "heirat", notiz: "In der Kapelle" }, { id: "s", art: "sonstiges", notiz: "Verlobung" });
  expect(aendertEtwas(b, familie(b), liesPartnerschaft(b, familie(b)))).toBe(false);
  expect(familie(setze(b, { stand: "geschieden", scheidung: { datum: "1990", ort: "" } })).ereignisse).toMatchObject([
    { id: "h", notiz: "In der Kapelle" }, { art: "scheidung", datum: { text: "1990" } }, { id: "s", notiz: "Verlobung" },
  ]);
});

test("„Nicht verheiratet“ bleibt gespeichert, bis eine Heirat dazukommt", () => {
  const b = setze(paar, { stand: "unverheiratet" });
  expect(familie(b).unverheiratet).toBe(true);
  expect(meldungZu(paar, familie(paar), { ...liesPartnerschaft(paar, familie(paar)), stand: "unverheiratet" })).toBe("Als nicht verheiratet eingetragen");
  expect(liesPartnerschaft(b, familie(b)).stand).toBe("unverheiratet");
  expect(setze(b, {})).toBe(b);
  // Eine geänderte Notiz lässt die Angabe stehen, eine Heirat nicht.
  expect(familie(aendereFamilie(b, familie(b).id, { ereignisse: [], notiz: "Nachbarn", kinderIds: [], entfernt: [] }, wer)).unverheiratet).toBe(true);
  const verheiratet = setze(b, { stand: "verheiratet" });
  expect(familie(verheiratet).unverheiratet).toBeUndefined();
  expect(familie(setze(verheiratet, { stand: "unverheiratet" }))).toMatchObject({ ereignisse: [], unverheiratet: true });
});

test("„Nicht verheiratet“ übersteht Ausgabe und Einlesen, Gäste sehen es nur bei Verstorbenen", () => {
  const b = setze(paar, { stand: "unverheiratet" });
  const datei = exportiereGedcom(b, "0");
  const { baum, hinweise } = importiereGedcom(datei, wer);
  expect(hinweise).toEqual([]);
  expect(familie(baum).unverheiratet).toBe(true);
  expect(exportiereGedcom({ ...baum, meta: b.meta }, "0")).toBe(datei);
  expect(familie(auszug(b, new Set(), 2026)).unverheiratet).toBeUndefined();
  const tot = [hanna.id, paul.id].reduce((s, id) => speicherePerson(s, { ...s.personen[id]!, ereignisse: [{ id: `t${id}`, art: "tod" }] }, wer), b);
  expect(familie(auszug(tot, new Set(), 2026)).unverheiratet).toBe(true);
});

test("Partnerschaften stehen nach Hochzeit oder erstem Kind, Undatiertes behält seinen Platz", () => {
  const f = (id: string, jahr?: string, kinderIds: string[] = []): Familie => ({
    ...familie(paar), id, kinderIds, ereignisse: jahr ? [{ id: `h${id}`, art: "heirat", datum: leseDatum(jahr) }] : [],
  });
  const kind = { ...neuePerson({ vorname: "Mia", nachname: "Muster", geschlecht: "w" }, wer), id: "mia", ereignisse: [{ id: "g", art: "geburt" as const, datum: leseDatum("um 1970") }] };
  const alle = [f("spaet", "3.5.1990"), f("offen"), f("mitte", undefined, ["mia"]), f("frueh", "1960"), f("unklar", "nach dem Krieg")];
  const person = { ...paar.personen[hanna.id]!, familienIds: alle.map((x) => x.id) };
  const b: Stammbaum = { ...paar, personen: { ...paar.personen, [hanna.id]: person, mia: kind }, familien: Object.fromEntries(alle.map((x) => [x.id, x])) };
  expect(partnerschaftenVon(b, person).map((x) => x.id)).toEqual(["frueh", "offen", "mitte", "spaet", "unklar"]);
  expect(b.personen[hanna.id]!.familienIds[0]).toBe("spaet");
});

test("Ein Stammbaum mit altem Aufbau bleibt beim Umstellen, wie er ist", () => {
  expect(migriere({ ...paar, schemaVersion: 11 })).toEqual(paar);
});

test("Haben zwei zugleich „Nicht verheiratet“ und eine Heirat eingetragen, gilt die Heirat", () => {
  const { baum, streit } = fuehreZusammen(paar, setze(paar, { stand: "unverheiratet" }), setze(paar, { stand: "verheiratet" }), wer);
  expect(streit).toEqual([]);
  expect(liesPartnerschaft(baum, familie(baum)).stand).toBe("verheiratet");
});

test("Namen nach Heirat und Scheidung nur auf Wunsch", () => {
  const b = setze(paar, { stand: "verheiratet", heirat: { datum: "1980", ort: "" }, nachHeirat: { [hanna.id]: "partner" } });
  expect(b.personen[hanna.id]!.namen).toMatchObject([{ name: "Beispiel", anlass: "heirat" }]);
  expect(b.personen[paul.id]!.namen).toBeUndefined();
  const p = { ...liesPartnerschaft(b, familie(b)), stand: "geschieden" as const };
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

describe("Name nach der Heirat bei schon eingetragenen Hochzeiten", () => {
  const fertig = mit({ id: "h", art: "heirat", datum: leseDatum("1980")! });
  const namen = (b: Stammbaum, p = hanna) => b.personen[p.id]!.namen?.map((n) => [n.name, n.anlass, n.datum?.text]);
  const frage = (b: Stammbaum, f: Familie, p = hanna) => fragenNachHeirat(b, b.familien[f.id]!).find((x) => x.person.id === p.id)!;
  const mitNamen = (b: Stammbaum, ...liste: Namensaenderung[]) => speicherePerson(b, { ...b.personen[hanna.id]!, namen: liste }, wer);

  test("lässt sich nachtragen, ändern und wieder entfernen", () => {
    expect(liesPartnerschaft(fertig, familie(fertig)).nachHeirat).toEqual({});
    const b = setze(fertig, { nachHeirat: { [hanna.id]: "partner" } });
    expect(namen(b)).toEqual([["Beispiel", "heirat", "1980"]]);
    expect(liesPartnerschaft(b, familie(b)).nachHeirat).toEqual({ [hanna.id]: "partner" });
    // Zur Wahl steht, was vor der Hochzeit galt, nicht der neue Name.
    expect([hanna, paul].map((p) => frage(b, familie(b), p).wahl[0]!.text)).toEqual(["Wie bisher: Muster", "Wie bisher: Beispiel"]);
    const id = b.personen[hanna.id]!.namen![0]!.id;
    const anders = setze(b, { nachHeirat: { [hanna.id]: selbstGetippt(" Beyspiel ") } });
    expect(anders.personen[hanna.id]!.namen).toMatchObject([{ id, name: "Beyspiel", datum: { text: "1980" } }]);
    expect(liesPartnerschaft(anders, familie(anders)).nachHeirat).toEqual({ [hanna.id]: "anders:Beyspiel" });
    expect(namen(setze(anders, { nachHeirat: { [hanna.id]: "gleich" } }))).toBeUndefined();
  });

  test("ohne Auswahl, mit „Wie bisher“ oder leerem „Anderer Name“ ändert sich nichts", () => {
    expect(setze(fertig, {})).toBe(fertig);
    expect(setze(fertig, { nachHeirat: { [hanna.id]: "gleich", [paul.id]: "unbekannt" } })).toBe(fertig);
    expect(setze(fertig, { nachHeirat: { [hanna.id]: selbstGetippt(" ") } })).toBe(fertig);
    const b = setze(fertig, { nachHeirat: { [hanna.id]: "partner" } });
    expect(setze(b, { nachHeirat: { [hanna.id]: selbstGetippt("") } })).toBe(b);
  });

  test("das Datum beim Namen zieht mit der Hochzeit mit, ein eigenes bleibt", () => {
    const heirat = (datum: string) => ({ heirat: { datum, ort: "" } });
    const ohne = setze(paar, { stand: "verheiratet", nachHeirat: { [hanna.id]: "partner" } });
    expect(namen(ohne)).toEqual([["Beispiel", "heirat", undefined]]);
    const b = setze(ohne, heirat("4.5.1980"));
    expect(namen(b)).toEqual([["Beispiel", "heirat", "4.5.1980"]]);
    expect(namen(setze(b, heirat("5.5.1980")))).toEqual([["Beispiel", "heirat", "5.5.1980"]]);
    expect(namen(setze(b, heirat("")))).toEqual([["Beispiel", "heirat", undefined]]);
    const eigenes = mitNamen(fertig, { id: "n", name: "Beispiel", anlass: "heirat", datum: leseDatum("1985")! });
    expect(namen(setze(eigenes, heirat("1981")))).toEqual([["Beispiel", "heirat", "1985"]]);
  });

  test("mit der Heirat geht der Name nur auf Wunsch, auch der nach der Scheidung", () => {
    const b = setze(fertig, { stand: "geschieden", nachHeirat: { [hanna.id]: "partner" }, nachScheidung: { [hanna.id]: "wieder Muster" } });
    expect(ehenamenVon(b, familie(b)).map((e) => e.name)).toEqual(["Beispiel"]);
    expect(namen(setze(b, { stand: "unverheiratet" }))).toHaveLength(2);
    expect(namen(setze(b, { stand: "unverheiratet", ehenamenWeg: true }))).toBeUndefined();
  });

  test("anderswo geänderte Namen überschreibt das Speichern nicht", () => {
    const b = setze(fertig, { nachHeirat: { [hanna.id]: "partner" } });
    const anfang = liesPartnerschaft(b, familie(b));
    const inzwischen = mitNamen(b, { ...b.personen[hanna.id]!.namen![0]!, name: "Beispiel-Muster" });
    const danach = setzePartnerschaft(inzwischen, familie(b).id, nurGeaenderteNamen(anfang, { ...anfang, heirat: { datum: "1980", ort: "Musterdorf" } }), wer);
    expect(namen(danach)?.[0]?.[0]).toBe("Beispiel-Muster");
  });

  test("bei mehreren Ehen gehört jeder Name zur richtigen, sonst bleibt es offen", () => {
    const otto = neuePerson({ vorname: "Otto", nachname: "Probst", geschlecht: "m" }, wer);
    const zwei = verknuepfe(fertig, hanna.id, otto, "partner", wer);
    const zweite = () => Object.values(zwei.familien).find((f) => f.partner1Id === otto.id || f.partner2Id === otto.id)!;
    const nach = (b: Stammbaum, f: Familie, neu: Partial<Partnerschaft>) => setzePartnerschaft(b, f.id, { ...liesPartnerschaft(b, b.familien[f.id]!), ...neu }, wer);
    const b = nach(zwei, zweite(), { stand: "verheiratet", nachHeirat: { [hanna.id]: "partner" } });
    expect(namen(b)).toEqual([["Probst", "heirat", undefined]]);
    const erste = familie(fertig);
    expect(liesPartnerschaft(b, b.familien[erste.id]!).nachHeirat).toEqual({});
    // Nachgetragen steht der Name der ersten Ehe vor dem der zweiten, und heute heißt sie wie nach der zweiten.
    expect(frage(b, erste).wahl[0]!.text).toBe("Wie bisher: Muster");
    const beide = nach(b, erste, { nachHeirat: { [hanna.id]: "partner" } });
    expect(namen(beide)!.map((n) => n[0])).toEqual(["Beispiel", "Probst"]);
    expect(nameMitGeburtsname(beide.personen[hanna.id]!)).toBe("Hanna Probst, geb.\u00A0Muster");
    expect(frage(beide, zweite()).wahl[0]!.text).toBe("Wie bisher: Beispiel");
    // Ein Name, der zu keiner passt, wird keiner zugeordnet.
    const fremd = mitNamen(zwei, { id: "n", name: "Fremd", anlass: "heirat" });
    for (const f of Object.values(fremd.familien)) expect(liesPartnerschaft(fremd, f).nachHeirat).toEqual({});
  });

  test("„geb. …“ in älteren Beständen zählt als beantwortet", () => {
    const b = speicherePerson(fertig, { ...hanna, familienIds: fertig.personen[hanna.id]!.familienIds, nachname: "Beispiel", weitereNamen: ["geb. Muster"] }, wer);
    const { bisher, wahl } = frage(b, familie(b));
    expect([bisher, wahl[0]!.text]).toEqual(["gleich", "Beispiel, geb. Muster"]);
    expect(setze(b, {})).toBe(b);
  });
});

describe("Angefangenes im Formular und ein neuer Stand", () => {
  const leer = { datum: "", ort: "" };
  const anfang: Partnerschaft = { stand: "verheiratet", heirat: { datum: "1980", ort: "" }, scheidung: leer, nachHeirat: {}, nachScheidung: {} };
  const form: Partnerschaft = { ...anfang, heirat: { datum: "1981", ort: "" } };

  test("Verschiedene Felder ergänzen sich", () => {
    const neu = { ...anfang, heirat: { datum: "1980", ort: "Musterdorf" } };
    for (const eigenes of [true, false]) expect(zieheNachPaar(form, anfang, neu, eigenes).heirat).toEqual({ datum: "1981", ort: "Musterdorf" });
  });

  test("Dasselbe Feld: hier Gespeichertes gilt, vom anderen Gerät bleibt das Getippte", () => {
    const neu = { ...anfang, heirat: { datum: "1982", ort: "" } };
    expect(zieheNachPaar(form, anfang, neu, true).heirat.datum).toBe("1982");
    expect(zieheNachPaar(form, anfang, neu, false).heirat.datum).toBe("1981");
  });

  test("Ein ungespeichertes „Nicht verheiratet“ löscht nicht, was eben gespeichert wurde", () => {
    const weg: Partnerschaft = { ...anfang, stand: "unverheiratet", ehenamenWeg: true };
    const neu = { ...anfang, heirat: { datum: "1980", ort: "Musterdorf" } };
    expect(zieheNachPaar(weg, anfang, neu, true)).toEqual(neu);
    expect(zieheNachPaar(weg, anfang, neu, false)).toMatchObject({ stand: "unverheiratet", ehenamenWeg: true });
    expect(zieheNachPaar(weg, anfang, anfang, true)).toEqual(weg);
  });
});
