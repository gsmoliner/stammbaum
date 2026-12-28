import { expect, test } from "vitest";
import { leseDatum } from "@/model/datum";
import { istVerwitwet, paartext } from "@/model/paartext";
import type { Ereignis, EreignisArt, Familie, Person, Stammbaum } from "@/model/typen";
import muster from "../fixtures/familie-muster.json";

const grund = muster as unknown as Stammbaum;
const e = (art: EreignisArt, datum = "", ort?: string): Ereignis => ({ id: art, art, ...(datum && { datum: leseDatum(datum) }), ...(ort && { ort }) });
const basis = { version: 1, geaendertAm: "2026-01-01T00:00:00Z", geaendertVon: "test@example.org" };
const mensch = (id: string, vorname: string, ereignisse: Ereignis[]) => ({ ...basis, id, vorname, nachname: "Muster", geschlecht: "u", ereignisse, medienIds: [], familienIds: ["f"] }) as unknown as Person;

/** Ein Paar mit Geburt 1950, `tod1` und `tod2` nach Bedarf. */
function paar(ereignisse: Ereignis[], tod1?: string, tod2?: string, mehr: Partial<Familie> = {}): [Stammbaum, Familie] {
  const tod = (d?: string) => [e("geburt", "1950"), ...(d === undefined ? [] : [e("tod", d)])];
  const familie = { ...basis, id: "f", partner1Id: "a", partner2Id: "b", kinderIds: [], ereignisse, ...mehr } as unknown as Familie;
  return [{ ...grund, personen: { a: mensch("a", "Hans", tod(tod1)), b: mensch("b", "Anna", tod(tod2)) }, familien: { f: familie } }, familie];
}

test("Schild an den Ringen: seit wann, wo und wie es geendet hat", () => {
  const text = (...x: Parameters<typeof paar>) => paartext(...paar(...x));
  expect(text([e("heirat", "21.7.1973", "Musterdorf")])).toBe("Verheiratet seit 21. Juli 1973, Musterdorf");
  expect(text([e("heirat", "um 1973")])).toBe("Verheiratet um 1973");
  expect(text([e("heirat")])).toBe("Verheiratet, Datum unbekannt");
  expect(text([e("heirat", "", "Musterdorf")])).toBe("Verheiratet, Musterdorf, Datum unbekannt");
  expect(text([e("heirat", "1980"), e("scheidung", "2004")], "2010")).toBe("Geschieden 2004, verheiratet ab 1980");
  expect(text([e("scheidung")])).toBe("Geschieden, Datum unbekannt");
  expect(paartext(...paar([e("scheidung")]), true)).toBe("Geschieden");
  expect(text([])).toBe("Keine Hochzeit eingetragen");
  expect(text([], undefined, undefined, { unverheiratet: true })).toBe("Nicht verheiratet");
});

test("Schild an den Ringen: das Ende durch den Tod des ersten der beiden", () => {
  const text = (tod1?: string, tod2?: string) => paartext(...paar([e("heirat", "1990")], tod1, tod2));
  expect(text("2003")).toBe("Verheiratet seit 1990, bis zum Tod von Hans 2003");
  expect(text("3.5.2003")).toBe("Verheiratet seit 1990, bis zum Tod von Hans am 3. Mai 2003");
  expect(text("")).toBe("Verheiratet seit 1990, bis zum Tod von Hans");
  expect(text("2010", "2003")).toBe("Verheiratet seit 1990, bis zum Tod von Anna 2003");
  // Wer zuerst starb, ist hier nicht sicher.
  expect(text("2003", "4.5.2003")).toBe("Verheiratet 1990");
  expect(text("um 2003", "2004")).toBe("Verheiratet 1990");
});

test("† an den Ringen nur, wenn genau einer verstorben ist und die beiden nicht geschieden sind", () => {
  const heirat = e("heirat", "1990");
  expect(istVerwitwet(...paar([heirat]))).toBe(false);
  expect(istVerwitwet(...paar([heirat], "2003"))).toBe(true);
  expect(istVerwitwet(...paar([], undefined, "2003"))).toBe(true);
  expect(istVerwitwet(...paar([heirat], "2003", "2010"))).toBe(false);
  expect(istVerwitwet(...paar([heirat, e("scheidung", "2000")], "2003"))).toBe(false);
});

test("Gäste: Von einer Scheidung zeigt der Link bei Lebenden nichts, also behauptet das Schild kein Ende", () => {
  const ehe = [e("heirat", "1990", "Musterdorf")];
  expect(paartext(...paar(ehe), true)).toBe("Verheiratet 1990, Musterdorf");
  expect(paartext(...paar(ehe, "2003"), true)).toBe("Verheiratet 1990, Musterdorf");
  expect(istVerwitwet(...paar(ehe, "2003"), true)).toBe(false);
  expect(paartext(...paar(ehe, "2003", "2010"), true)).toBe("Verheiratet seit 1990, Musterdorf, bis zum Tod von Hans 2003");
});
