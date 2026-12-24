import { expect, test } from "vitest";
import { loeschePerson, neuePerson, speicherePerson } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { loescheFoto, fuegeFotosHinzu } from "@/model/fotos";
import type { Person, Stammbaum } from "@/model/typen";
import { erreichbar, protokolliere, zurueckZu } from "@/model/verlauf";
import { fuehreZusammen } from "@/model/zusammenfuehren";
import { baum, urheber, verknuepfungsfehler } from "./muster";

const wer = { von: "x", zeit: "2026-12-24T12:00:00.000Z" };
const fuehre = (h: Stammbaum, d: Stammbaum, wahl = {}) => {
  const e = fuehreZusammen(baum, h, d, wer, wahl);
  expect(verknuepfungsfehler(e.baum)).toEqual([]);
  return e;
};
const mit = (id: string, felder: Partial<Person>, b = baum) => speicherePerson(b, { ...b.personen[id]!, ...felder }, urheber);
const ohneZeit = (b: Stammbaum) => ({ ...b, meta: { ...b.meta, geaendert: "" } });

test("nur eine Seite geändert: diese gilt, ohne Rückfrage", () => {
  const neu = mit("p_karl", { beruf: "Wirt" });
  expect(ohneZeit(fuehre(baum, neu).baum)).toEqual(ohneZeit(neu));
  const h = fuehre(neu, baum);
  expect(h.streit).toEqual([]);
  expect(h.baum.personen).toEqual(neu.personen);
  expect(fuehre(baum, baum).baum.verlauf).toEqual(baum.verlauf);
});

test("verschiedene Angaben derselben Person kommen beide hinein", () => {
  const p = baum.personen.p_karl!;
  const { baum: b, streit } = fuehre(
    mit("p_karl", { beruf: "Wirt", weitereNamen: ["Hier"] }),
    mit("p_karl", { notiz: "Neu erzählt", weitereNamen: ["Dort"], ereignisse: [...p.ereignisse, { id: "w", art: "wohnort", ort: "Musterdorf" }] }),
  );
  expect(streit).toEqual([]);
  expect(b.personen.p_karl).toMatchObject({ beruf: "Wirt", notiz: "Neu erzählt", weitereNamen: expect.arrayContaining(["Hier", "Dort"]) as string[] });
  expect(b.personen.p_karl!.ereignisse).toHaveLength(p.ereignisse.length + 1);
});

test("dieselbe Angabe: fragen, beide Fassungen zeigen, Antwort gilt; auch bei neu ergänzten Lebensdaten", () => {
  const geburt = (jahr: string, id: string) => [{ id, art: "geburt" as const, datum: leseDatum(jahr) }];
  const h = mit("p_ignaz", { beruf: "Wirt", ereignisse: geburt("1801", "e1") });
  const d = mit("p_ignaz", { beruf: "Bauer", ereignisse: geburt("1802", "e2") });
  const basis = mit("p_ignaz", { ereignisse: [] });
  const fuehre = (a: Stammbaum, b: Stammbaum, wahl = {}) => fuehreZusammen(basis, a, b, wer, wahl);
  const { streit } = fuehre(h, d);
  expect(streit.map(({ was, hier, dort }) => [was, hier, dort])).toEqual(expect.arrayContaining([["Geburt", "1801", "1802"], ["Beruf", "Wirt", "Bauer"]]));
  const wahl = Object.fromEntries(streit.map((f) => [f.schluessel, f.was === "Beruf" ? "hier" : "dort"]));
  const fertig = fuehre(h, d, wahl);
  expect(fertig.streit).toEqual([]);
  expect(fertig.baum.personen.p_ignaz).toMatchObject({ beruf: "Wirt", ereignisse: [{ datum: { text: "1802" } }] });
  expect(fertig.baum.personen.p_ignaz!.ereignisse).toHaveLength(1);
});

test("gelöscht und zugleich geändert: fragen; bloß gelöscht: weg, samt Papierkorb", () => {
  const weg = loeschePerson(baum, "p_karl", urheber);
  const einfach = fuehre(weg, mit("p_ignaz", { beruf: "Bauer" }));
  expect(einfach.streit).toEqual([]);
  expect(einfach.baum.personen.p_karl).toBeUndefined();
  expect(einfach.baum.papierkorb).toHaveLength(baum.papierkorb.length + 1);
  const d = mit("p_karl", { beruf: "Bauer" });
  const { streit } = fuehre(weg, d);
  expect(streit).toMatchObject([{ schluessel: "personen/p_karl", hier: "gelöscht", dort: "geändert (Beruf)" }]);
  const bleibt = fuehre(weg, d, { "personen/p_karl": "dort" }).baum;
  expect(bleibt.personen.p_karl!.beruf).toBe("Bauer");
  expect(bleibt.papierkorb).toHaveLength(baum.papierkorb.length);
  expect(fuehre(weg, d, { "personen/p_karl": "hier" }).baum.personen.p_karl).toBeUndefined();
});

test("Verknüpfungen bleiben heil: Kind dort, Löschen hier, neue Fotos auf beiden Seiten", () => {
  const f = Object.values(baum.familien).find((x) => x.partner1Id && x.partner2Id && x.kinderIds.length)!;
  const kind = (vorname: string) => neuePerson({ vorname, nachname: "Muster", geschlecht: "w" }, urheber);
  const [a, b] = [kind("Anna"), kind("Berta")];
  const dazu = (k: Person) => {
    const mitKind = { ...baum, personen: { ...baum.personen, [k.id]: { ...k, elternFamilieId: f.id } }, familien: { ...baum.familien, [f.id]: { ...f, kinderIds: [...f.kinderIds, k.id], rev: 9 } } };
    return mitKind;
  };
  const beide = fuehre(dazu(a), dazu(b));
  expect(beide.streit).toEqual([]);
  expect(beide.baum.familien[f.id]!.kinderIds).toEqual([...f.kinderIds, b.id, a.id]);
  for (const wahl of ["hier", "dort"] as const) {
    const { streit } = fuehre(loeschePerson(baum, f.partner1Id!, urheber), dazu(b));
    fuehre(loeschePerson(baum, f.partner1Id!, urheber), dazu(b), Object.fromEntries(streit.map((s) => [s.schluessel, wahl])));
  }
  const foto = (id: string) => fuegeFotosHinzu(baum, [{ id, dateiname: `${id}.jpg`, personId: "p_karl" }], urheber);
  const fotos = fuehre(foto("m_h"), foto("m_d")).baum;
  expect(fotos.personen.p_karl!.medienIds).toEqual(expect.arrayContaining(["m_h", "m_d"]));
  const ohne = fuehreZusammen(foto("m_x"), loescheFoto(foto("m_x"), "m_x", urheber), foto("m_x"), wer).baum;
  expect(ohne.personen.p_karl!.medienIds).not.toContain("m_x");
});

test("Name, Stammperson, Orte und ausgeblendete Hinweise", () => {
  const h = { ...baum, meta: { ...baum.meta, titel: "Hier" }, orte: { ...baum.orte, a: { name: "a", quelle: "hand" as const } }, ignorierteHinweise: ["x"] };
  const d = { ...baum, meta: { ...baum.meta, titel: "Dort", stammpersonId: "p_karl" }, orte: { ...baum.orte, b: { name: "b", quelle: "hand" as const } }, ignorierteHinweise: ["y"] };
  const { baum: b, streit } = fuehre(h, d);
  expect(streit).toMatchObject([{ schluessel: "titel", hier: "Hier", dort: "Dort" }]);
  expect(b.meta.stammpersonId).toBe("p_karl");
  expect(b.orte).toMatchObject({ a: {}, b: {} });
  expect(b.ignorierteHinweise).toEqual(["y", "x"]);
});

test("Verlauf: ein Eintrag nennt die Änderungen von hier und führt zum Stand von dort zurück", () => {
  const h = protokolliere(baum, mit("p_ignaz", { beruf: "Wirt" }), urheber, "Gespeichert");
  const d = protokolliere(baum, mit("p_karl", { beruf: "Bauer" }), { ...urheber, von: "y" }, "Gespeichert");
  const { baum: b } = fuehre(h, d);
  expect(b.verlauf).toHaveLength(d.verlauf.length + 1);
  expect(b.verlauf.at(-1)!.details).toEqual([h.verlauf.at(-1)!.text]);
  const stelle = b.verlauf.length - 2;
  expect(erreichbar(b.verlauf, stelle)).toBe(true);
  const zurueck = zurueckZu(b, stelle, wer);
  expect(zurueck.personen.p_ignaz!.beruf).toBe(baum.personen.p_ignaz!.beruf);
  expect(zurueck.personen.p_karl!.beruf).toBe("Bauer");
});
