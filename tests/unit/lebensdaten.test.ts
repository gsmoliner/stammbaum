import { expect, test } from "vitest";
import { ereignis } from "@/model/abfragen";
import { kannLeben, liesLebensdatum, mitLebensdatum, nurBegraebnis, verliertAngaben, type Lebensart, type Lebensdatum } from "@/model/lebensdaten";
import type { Ereignis, Person } from "@/model/typen";
import { baum } from "./muster";

const p = (id: string) => baum.personen[id]!;
const mit = (ereignisse: Ereignis[]): Person => ({ ...p("p_ignaz"), ereignisse });
const aendere = (person: Person, art: Lebensart, neu: Partial<Lebensdatum>) => {
  const anfang = liesLebensdatum(person, art);
  return mitLebensdatum(person, art, anfang, { ...anfang, ...neu });
};

test("Geburt: Datum und Ort ändern, alles andere am Ereignis bleibt", () => {
  const person = mit([{ id: "g", art: "geburt", zeit: "04:00", notiz: "zu Hause", ort: "Musterdorf" }]);
  expect(ereignis(aendere(person, "geburt", { datum: "um 1850" }), "geburt")).toMatchObject({ id: "g", zeit: "04:00", notiz: "zu Hause", ort: "Musterdorf", datum: { text: "um 1850", art: "um" } });
  expect(ereignis(aendere(person, "geburt", { ort: "" }), "geburt")).toEqual({ id: "g", art: "geburt", zeit: "04:00", notiz: "zu Hause" });
});

test("Ohne Änderung bleibt es dieselbe Person, auch bei einem Todesfall, der nur aus dem Alter folgt", () => {
  const alt = mit([{ id: "g", art: "geburt", datum: { text: "1850", art: "genau", von: { j: 1850 } } }]);
  expect(aendere(alt, "geburt", { datum: " 1850 " })).toBe(alt);
  expect(aendere(alt, "tod", {})).toBe(alt);
  expect(kannLeben(alt)).toBe(false);
  expect(aendere(p("p_johann"), "tod", {})).toBe(p("p_johann"));
});

test("Geburt: leere Felder lassen kein leeres Ereignis zurück", () => {
  const person = mit([{ id: "g", art: "geburt", ort: "Musterdorf" }]);
  expect(aendere(person, "geburt", { ort: " " }).ereignisse).toEqual([]);
});

test("Verstorben gilt ohne Angaben und lässt sich zurücknehmen", () => {
  const lebend = p("p_monika");
  const tot = aendere(lebend, "tod", { verstorben: true });
  expect(Object.keys(ereignis(tot, "tod")!)).toEqual(["id", "art"]);
  expect(verliertAngaben(tot)).toBe(false);
  expect(aendere(tot, "tod", { datum: "1999", ort: "Musterdorf" }).ereignisse.filter((e) => e.art === "tod")).toHaveLength(1);
  expect(kannLeben(tot)).toBe(true);
  expect(aendere(tot, "tod", { verstorben: false }).ereignisse).toEqual(lebend.ereignisse);
  expect(verliertAngaben(p("p_walter"))).toBe(true);
  // Ein geleertes Sterbedatum macht niemanden wieder lebendig.
  expect(ereignis(aendere(p("p_walter"), "tod", { datum: "", ort: "" }), "tod")).toBeDefined();
});

test("Begräbnis: ändern, und ganz geleert bleibt die Person verstorben", () => {
  const person = mit([{ id: "b", art: "begraebnis", ort: "Musterdorf" }]);
  expect(nurBegraebnis(person)).toBe(true);
  expect(aendere(person, "begraebnis", { datum: "3.4.1920" }).ereignisse).toMatchObject([{ id: "b", art: "begraebnis", ort: "Musterdorf", datum: { text: "3.4.1920" } }]);
  expect(aendere(person, "begraebnis", { ort: "" }).ereignisse).toEqual([{ id: "b", art: "tod" }]);
  const mitTod = aendere(person, "tod", { datum: "1920" });
  expect(nurBegraebnis(mitTod)).toBe(false);
  expect(aendere(mitTod, "begraebnis", { ort: "" }).ereignisse.map((e) => e.art)).toEqual(["tod"]);
});

test("Was inzwischen anderswo eingetragen wurde, bleibt", () => {
  const person = mit([{ id: "g", art: "geburt" }]);
  const anfang = liesLebensdatum(person, "geburt");
  const inzwischen = mit([{ id: "g", art: "geburt", ort: "Beispielbach" }]);
  expect(ereignis(mitLebensdatum(inzwischen, "geburt", anfang, { ...anfang, datum: "1850" }), "geburt")).toMatchObject({ ort: "Beispielbach", datum: { text: "1850" } });
});
