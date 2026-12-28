import { heiratspartner, teileName, trageHeiratMitPersonEin, trageNamensheiratEin } from "@/model/namensheirat";
import { expect, test } from "vitest";
import { ereignis, familienVon } from "@/model/abfragen";
import { paarZu, personAus, plaetze, trageAlleEin, type Entwuerfe, type Platz } from "@/model/anfang";
import { aendereFamilie, neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { paarOhneHeirat, trageHeiratEin, uebernimmAntwort, type Heiratsantwort } from "@/model/heirat";
import { leererStammbaum } from "@/model/leer";
import type { Stammbaum } from "@/model/typen";

const wer = { von: "test", zeit: "2026-12-28T10:00:00Z" };
const hanna = neuePerson({ vorname: "Hanna", nachname: "Muster", geschlecht: "w" }, wer);
const paul = neuePerson({ vorname: "Paul", nachname: "Beispiel", geschlecht: "m" }, wer);
const allein = speicherePerson(leererStammbaum("Test", wer.zeit), hanna, wer);
const zuZweit = verknuepfe(allein, hanna.id, paul, "partner", wer);
const heirat = (b: Stammbaum) => Object.values(b.familien).flatMap((f) => ereignis(f, "heirat") ?? []);
const namen = (b: Stammbaum, id: string) => (b.personen[id]!.namen ?? []).map((n) => [n.name, n.anlass, n.datum?.text]);

test("„Ja“ trägt Heirat und Namen ein, „Nein“ nur „nicht verheiratet“, alles andere nichts", () => {
  const antwort: Heiratsantwort = { verheiratet: "ja", datum: "4.5.1980", ort: " Musterstadt ", danach: ["partner", "gleich"] };
  const b = uebernimmAntwort(zuZweit, hanna.id, paul.id, antwort, wer);
  expect(heirat(b)).toMatchObject([{ datum: { text: "4.5.1980" }, ort: "Musterstadt" }]);
  expect(namen(b, hanna.id)).toEqual([["Beispiel", "heirat", "4.5.1980"]]);
  expect(namen(b, paul.id)).toEqual([]);
  for (const verheiratet of ["unbekannt", undefined] as const) {
    expect(uebernimmAntwort(zuZweit, hanna.id, paul.id, { ...antwort, verheiratet }, wer)).toBe(zuZweit);
  }
  const nein = uebernimmAntwort(zuZweit, hanna.id, paul.id, { ...antwort, verheiratet: "nein" }, wer);
  expect(Object.values(nein.familien)[0]).toMatchObject({ unverheiratet: true, ereignisse: [] });
  expect(namen(nein, hanna.id)).toEqual([]);
  expect(Object.keys(heirat(uebernimmAntwort(zuZweit, hanna.id, paul.id, { verheiratet: "ja" }, wer))[0]!).sort()).toEqual(["art", "id"]);
});

test("Die Namen danach entstehen aus denen vor der Heirat", () => {
  const b = uebernimmAntwort(zuZweit, hanna.id, paul.id, { verheiratet: "ja", danach: ["partner", "partner"] }, wer);
  expect([namen(b, hanna.id)[0]![0], namen(b, paul.id)[0]![0]]).toEqual(["Beispiel", "Muster"]);
});

test("eine eingetragene Hochzeit oder Scheidung wird nie überschrieben", () => {
  const f = Object.values(zuZweit.familien)[0]!;
  const da = trageHeiratEin(zuZweit, f.id, wer, { datum: "1975" });
  expect(uebernimmAntwort(da, hanna.id, paul.id, { verheiratet: "ja", datum: "1980", danach: ["partner"] }, wer)).toBe(da);
  expect(trageHeiratEin(da, f.id, wer, { datum: "1980" })).toBe(da);
  const geschieden = aendereFamilie(zuZweit, f.id, { ereignisse: [{ id: "e", art: "scheidung" }], kinderIds: [], entfernt: [] }, wer);
  expect(paarOhneHeirat(geschieden, hanna.id, paul.id)).toBeUndefined();
});

test("Heirat mit wem: alle Partner stehen zur Wahl, die eingetragene Hochzeit bleibt und bekommt nur ein fehlendes Datum", () => {
  const partner = (b: Stammbaum) => heiratspartner(b, b.personen[hanna.id]!);
  expect(partner(allein)).toEqual([]);
  const tom = neuePerson({ vorname: "Tom", nachname: "Probst", geschlecht: "m" }, wer);
  const zwei = verknuepfe(zuZweit, hanna.id, tom, "partner", wer);
  const [mitPaul, mitTom] = partner(zwei);
  expect(partner(zwei)).toMatchObject([{ partner: { id: paul.id } }, { partner: { id: tom.id } }]);
  expect(mitPaul!.heirat).toBeUndefined();

  const ohneDatum = trageNamensheiratEin(zwei, mitTom!.familieId, "", wer);
  expect(partner(ohneDatum).find((h) => h.partner.id === tom.id)!.heirat).toBeDefined();
  const mitDatum = trageNamensheiratEin(ohneDatum, mitTom!.familieId, "1980", wer);
  expect(mitDatum.familien[mitTom!.familieId]!.ereignisse).toMatchObject([{ art: "heirat", datum: { text: "1980" } }]);
  expect(trageNamensheiratEin(mitDatum, mitTom!.familieId, "1990", wer)).toBe(mitDatum);
});

test("Heirat mit wem: „Nicht verheiratet“ gilt nach der Wahl nicht mehr", () => {
  const f = familienVon(zuZweit, zuZweit.personen[hanna.id]!)[0]!;
  const nein = uebernimmAntwort(zuZweit, hanna.id, paul.id, { verheiratet: "nein" }, wer);
  expect(heiratspartner(nein, nein.personen[hanna.id]!)).toMatchObject([{ unverheiratet: true }]);
  const doch = trageNamensheiratEin(nein, f.id, "1980", wer);
  expect(heiratspartner(doch, doch.personen[hanna.id]!)).toMatchObject([{ unverheiratet: false, heirat: { datum: { text: "1980" } } }]);
});

test("Heirat mit jemandem aus dem Stammbaum: wird Partner, ein schon eingetragener nicht doppelt", () => {
  const tom = neuePerson({ vorname: "Tom", nachname: "Probst", geschlecht: "m" }, wer);
  const fremd = { ...zuZweit, personen: { ...zuZweit.personen, [tom.id]: tom } };
  const mitTom = trageHeiratMitPersonEin(fremd, hanna.id, tom.id, "1990", wer);
  expect(heiratspartner(mitTom, mitTom.personen[hanna.id]!)).toHaveLength(2);
  expect(heiratspartner(mitTom, mitTom.personen[tom.id]!)).toMatchObject([{ partner: { id: hanna.id }, heirat: { datum: { text: "1990" } } }]);
  expect(trageHeiratMitPersonEin(mitTom, hanna.id, tom.id, "1990", wer)).toBe(mitTom);
  expect(trageHeiratMitPersonEin(fremd, hanna.id, "weg", "1990", wer)).toBe(fremd);
});

test("Getippter Name: das letzte Wort ist der Nachname", () => {
  expect(teileName(" Maria  Anna Probst ")).toEqual({ vorname: "Maria Anna", nachname: "Probst" });
  expect(teileName("Maria")).toEqual({ vorname: "Maria", nachname: "" });
});

function trage(b: Stammbaum, liste: Platz[], entwuerfe: Entwuerfe, antworten: Record<string, Heiratsantwort>) {
  return trageAlleEin(b, liste.map((platz) => ({ platz, entwurf: entwuerfe[platz.schluessel]!, person: personAus(platz, entwuerfe[platz.schluessel]!, wer) })), antworten, wer);
}

test("geführter Anfang: Bei den Eltern kommt die Frage erst beim zweiten, egal in welcher Reihenfolge", () => {
  const [vater, mutter] = plaetze(allein, hanna, "eltern") as [Platz, Platz];
  expect(paarZu(allein, vater, {})).toBeUndefined();
  const entwuerfe = { [vater.schluessel]: { vorname: "Josef" }, [mutter.schluessel]: { vorname: "Anna", nachname: "Probst" } };
  const [ausVater, ausMutter] = [paarZu(allein, vater, entwuerfe)!, paarZu(allein, mutter, entwuerfe)!];
  expect(ausVater).toEqual(ausMutter);
  expect(ausVater.paar).toMatchObject([{ vorname: "Josef", nachname: "Muster" }, { vorname: "Anna", nachname: "Probst" }]);
  const antworten = { [ausVater.schluessel]: { verheiratet: "ja", datum: "1950", danach: ["gleich", "partner"] } } satisfies Record<string, Heiratsantwort>;

  const pruefe = (b: Stammbaum) => {
    expect(heirat(b)).toMatchObject([{ datum: { text: "1950" } }]);
    const anna = Object.values(b.personen).find((p) => p.vorname === "Anna")!;
    expect(namen(b, anna.id)).toEqual([["Muster", "heirat", "1950"]]);
  };
  pruefe(trage(allein, [vater, mutter], entwuerfe, antworten));
  for (const [erste, zweite] of [[vater, mutter], [mutter, vater]] as const) {
    const halb = trage(allein, [erste], entwuerfe, antworten);
    expect(heirat(halb)).toEqual([]);
    pruefe(trage(halb, [zweite], entwuerfe, antworten));
  }
});

test("geführter Anfang: Partner, der auch Elternteil des schon eingetragenen Kindes ist", () => {
  const kind = neuePerson({ vorname: "Tom", nachname: "Muster", geschlecht: "m" }, wer);
  const mitKind = verknuepfe(allein, hanna.id, kind, "kind", wer);
  const platz = plaetze(mitKind, mitKind.personen[hanna.id]!, "familie")[0]!;
  const entwuerfe: Entwuerfe = { [platz.schluessel]: { vorname: "Paul", nachname: "Beispiel", geschlecht: "m" } };
  const b = trage(mitKind, [platz], entwuerfe, { [paarZu(mitKind, platz, entwuerfe)!.schluessel]: { verheiratet: "ja" } });
  expect(Object.values(b.familien)).toMatchObject([{ kinderIds: [kind.id], ereignisse: [{ art: "heirat" }] }]);
});
