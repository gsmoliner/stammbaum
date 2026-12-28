import { expect, test } from "vitest";
import { lebensweg, schildchen } from "@/model/personenkopf";
import type { Person, Stammbaum } from "@/model/typen";
import { baum } from "./muster";

const p = (id: string) => baum.personen[id]!;
const mit = (person: Person): Stammbaum => ({ ...baum, personen: { ...baum.personen, [person.id]: person } });
const titel = (person: Person, gast = false) => lebensweg(mit(person), person, gast).map((s) => s.titel);

test("Lebensweg: Geburt, Ehen der Reihe nach, Tod mit Alter oder heute", () => {
  expect(lebensweg(baum, p("p_johann")).map((s) => [s.titel, s.wert, ...s.weiteres])).toEqual([
    ["Geboren", "14. März 1868", "Musterdorf"],
    ["Verheiratet mit", "Theresia Muster", "18. Februar 1894", "3\u00A0Kinder"],
    ["Gestorben", "2. November 1941", "Musterdorf", "wurde 73 Jahre alt"],
  ]);
  expect(titel(p("p_friedrich"))).toEqual(["Geboren", "Verheiratet mit", "Verheiratet mit", "Heute"]);
});

test("Lebensweg: alle Partner, die Ringe passen zum Stand", () => {
  const friedrich = p("p_friedrich");
  const familien = { ...baum.familien };
  const mehr = ["a", "b"].map((id) => {
    familien[id] = { ...baum.familien.f_karl!, id, partner1Id: friedrich.id, partner2Id: "p_theresia", kinderIds: [], ereignisse: id === "a" ? [{ id: "s", art: "scheidung", datum: { text: "1999", art: "genau", von: { j: 1999 } } }] : [] };
    return id;
  });
  const person = { ...friedrich, familienIds: [...friedrich.familienIds, ...mehr] };
  const paare = lebensweg({ ...mit(person), familien }, person).filter((s) => s.zeichen === "paar");
  expect(paare.map((s) => s.paar)).toEqual(["ehe", "ehe", "getrennt", "partner"]);
  expect(paare[2]!.weiteres).toEqual(["geschieden 1999"]);
});

test("Lebensweg: Fehlendes wird benannt, ganz ohne Angaben bleibt er für Gäste leer", () => {
  const leer = { ...p("p_ignaz"), ereignisse: [] };
  expect(lebensweg(mit(leer), leer, true)).toEqual([]);
  // Der Eigentümer trägt Geburt und Tod hier ein, daher sieht er beides immer.
  expect(lebensweg(mit(leer), leer).map((s) => [s.titel, s.wert, s.fehlt])).toEqual([["Geboren", "nicht bekannt", "Geburtsdatum"], ["Heute", "Alter nicht bekannt", undefined]]);
  const nurGrab: Person = { ...leer, ereignisse: [{ id: "x", art: "begraebnis", ort: "Musterdorf" }] };
  expect(lebensweg(mit(nurGrab), nurGrab).map((s) => [s.titel, s.wert])).toEqual([["Geboren", "nicht bekannt"], ["Begraben", "Musterdorf"]]);
  // Geboren 1850 ohne Todeseintrag: sicher verstorben, aber nicht bekannt, wann.
  const alt: Person = { ...leer, ereignisse: [{ id: "x", art: "geburt", datum: { text: "1850", art: "genau", von: { j: 1850 } } }] };
  expect(lebensweg(mit(alt), alt).map((s) => [s.titel, s.wert])).toEqual([["Geboren", "1850"], ["Gestorben", "nicht bekannt"]]);
});

test("Lebensweg: nennt dem Eigentümer, was noch fehlt, Gästen nicht", () => {
  const alt = (geburt: object, tod: object): Person => ({ ...p("p_ignaz"), ereignisse: [{ id: "g", art: "geburt", ...geburt }, { id: "t", art: "tod", ...tod }] });
  const datum = { text: "1850", art: "genau", von: { j: 1850 } };
  const fehlt = (person: Person, gast = false) => lebensweg(mit(person), person, gast).filter((s) => s.zeichen !== "paar").map((s) => s.fehlt);
  expect(fehlt(alt({ datum }, { ort: "Musterdorf" }))).toEqual(["Geburtsort", "Sterbedatum"]);
  expect(fehlt(alt({ datum, ort: "Musterdorf" }, {}))).toEqual([undefined, "Sterbedatum"]);
  expect(fehlt(alt({ datum }, {}), true)).toEqual([undefined, undefined]);
});

test("Lebensweg: Gäste sehen bei Lebenden nur, mit wem jemand zusammen ist", () => {
  expect(titel({ ...p("p_friedrich"), lebt: true, ereignisse: [] }, true)).not.toContain("Geboren");
});

test("Schildchen: verwandt, angeheiratet, der Beginn selbst, gar nicht", () => {
  const s = (stamm: string, id: string) => schildchen(baum, p(stamm), p(id));
  expect(s("p_friedrich", "p_johann")).toBe("Großvater von Friedrich");
  expect(s("p_peter", "p_johann")).toBe("Urgroßvater von Peter");
  expect(s("p_friedrich", "p_friedrich")).toBe("Hier beginnt der Stammbaum");
  expect(s("p_friedrich", "p_ignaz")).toBeUndefined();
  expect(s("p_ingrid", "p_johann")).toBe("Durch Heirat mit Ingrid verwandt");
});

/** Gerade Linie hinauf: 0 ist Kind von 1, 1 von 2 … */
function linie(laenge: number): Stammbaum {
  const personen: Stammbaum["personen"] = {};
  const familien: Stammbaum["familien"] = {};
  for (let i = 0; i <= laenge; i++) {
    personen[i] = { ...p("p_ignaz"), id: `${i}`, vorname: `N${i}`, elternFamilieId: i < laenge ? `f${i + 1}` : undefined, familienIds: i ? [`f${i}`] : [] };
    if (i) familien[`f${i}`] = { ...baum.familien.f_karl!, id: `f${i}`, partner1Id: `${i}`, partner2Id: undefined, kinderIds: [`${i - 1}`] };
  }
  return { ...baum, personen, familien };
}

test("Schildchen: ferne Vorfahren ohne „Urururur…“", () => {
  const b = linie(12);
  const s = (n: number) => schildchen(b, b.personen[0]!, b.personen[n]!);
  expect(s(5)).toBe("Urururgroßvater von N0");
  expect(s(12)).toBe("Vorfahr von N0, 12 Generationen zurück");
  expect(schildchen(b, b.personen[12]!, b.personen[0]!)).toBe("Weit verwandt mit N12");
});
