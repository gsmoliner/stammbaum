import { expect, test } from "vitest";
import { berechneBaum } from "@/model/baumlayout";
import { beitragszeilen, mitEigenen, neuigkeitenFuer, nochOffene, wasUebernommen, WARTET_HOECHSTENS, type Beitrag } from "@/model/beitrag";
import { fehlendeEltern } from "@/model/bearbeiten";
import { leereAntwort, liesAntwort, uebernimm, vorschlaege } from "@/model/ergaenzung";
import { LEERE_PERSON, type NochJemand } from "@/model/nochjemand";
import { schneideZu } from "@/model/zweig";
import type { Stammbaum } from "@/model/typen";
import { baum, urheber, verknuepfungsfehler } from "./muster";

const zeit = "2026-12-26T12:00:00.000Z";
const beitrag = (brief: string, personId: string, n: Partial<NochJemand>): Beitrag => ({ brief, zeit, personId, angaben: { ...leereAntwort(), nochJemand: [{ ...LEERE_PERSON, ...n }] } });
const ohneMutter = Object.values(baum.personen).find((p) => fehlendeEltern(baum, p).includes("mutter"))!;

test("Eigene Vorschläge stehen gestrichelt im Bild, der Stammbaum bleibt unverändert", () => {
  const vorher = structuredClone(baum);
  const kindsfamilie = baum.familien.f_1 ?? Object.values(baum.familien).find((f) => f.partner1Id && f.partner2Id)!;
  const liste = [
    beitrag("a", ohneMutter.id, { rolle: "mutter", vorname: "Berta", geburt: "um 1800" }),
    beitrag("b", kindsfamilie.partner1Id!, { rolle: "sohn", vorname: "Zacharias", familieId: kindsfamilie.id }),
    beitrag("c", ohneMutter.id, { rolle: "schwester", vorname: "Yvonne" }),
    beitrag("weg", "gibt-es-nicht", { rolle: "mutter", vorname: "Xenia" }),
  ];
  const { baum: mit, eigene } = mitEigenen(baum, liste);
  expect(baum).toEqual(vorher);
  expect([...eigene.keys()]).toEqual(["eigen-a-0", "eigen-b-0", "eigen-c-0"]);
  expect(verknuepfungsfehler(mit)).toEqual([]);
  expect(mit.familien[kindsfamilie.id]!.kinderIds).toContain("eigen-b-0");
  expect(fehlendeEltern(mit, mit.personen[ohneMutter.id]!)).not.toContain("mutter");

  const bild = berechneBaum(mit, ohneMutter.id, { mitPartnern: true, gast: true, offene: eigene });
  expect(bild.kaesten.some((k) => k.personId === "eigen-a-0" && !k.fehlt)).toBe(true);
  // Über einer erst vorgeschlagenen Mutter stehen keine weiteren leeren Felder.
  expect(bild.kaesten.some((k) => k.fehlt && k.personId.startsWith("eigen-"))).toBe(false);
  expect(bild.linien.some((l) => l.art === "offen")).toBe(true);
});

test("Wer inzwischen eingetragen ist, erscheint nicht doppelt", () => {
  const b = beitrag("a", ohneMutter.id, { rolle: "mutter", vorname: "Berta" });
  const [v] = vorschlaege(baum, ohneMutter, b.angaben);
  if (v?.art !== "nochJemand") throw new Error("Vorschlag fehlt");
  const danach = uebernimm(baum, ohneMutter.id, [{ vorschlag: v, ziel: v.ziele[0]!.wert }], urheber);
  expect(mitEigenen(danach, [b]).eigene.size).toBe(0);
});

test("Entschiedenes und Altes verschwindet beim Gast", () => {
  const liste = ["a", "b"].map((brief) => beitrag(brief, "x", { vorname: "A" }));
  expect(nochOffene(liste, ["a"], Date.parse(zeit)).map((b) => b.brief)).toEqual(["b"]);
  expect(nochOffene(liste, [], Date.parse(zeit) + WARTET_HOECHSTENS + 1)).toEqual([]);
});

test("Kind aus dem Baum heraus: die angetippte Partnerschaft steht vorn", () => {
  const p = Object.values(baum.personen).find((x) => x.familienIds.length > 1)!;
  for (const familieId of p.familienIds) {
    const [v] = vorschlaege(baum, p, beitrag("a", p.id, { rolle: "tochter", vorname: "Zenzi", familieId }).angaben);
    expect(v?.art === "nochJemand" && v.ziele[0]!.wert).toBe(`neu:${familieId}`);
  }
  const roh = { schemaVersion: 1, personen: [{ nochJemand: [{ ...LEERE_PERSON, vorname: "Zenzi", familieId: "f".repeat(500) }] }] };
  expect(liesAntwort(roh).personen[0]!.nochJemand[0]!.familieId).toHaveLength(200);
});

test("Zweig-Link: Wo die Eltern nur abgeschnitten sind, gibt es keine Lücke", () => {
  const p = Object.values(baum.personen).find((x) => x.elternFamilieId && x.familienIds.length)!;
  const zweig = schneideZu(baum, { personId: p.id });
  expect(zweig.personen[p.id]).toMatchObject({ elternNichtHier: true });
  expect(fehlendeEltern(zweig, zweig.personen[p.id]!)).toEqual([]);
  expect(JSON.stringify(zweig)).not.toContain(p.elternFamilieId!);
});

test("„Neu in der Familie“ nennt nur die Art der Angabe, nur Gezeigte und von Lebenden nichts Genaues", () => {
  const n = { rolle: "mutter", vorname: "Berta" } as const;
  const [mutter] = vorschlaege(baum, ohneMutter, beitrag("a", ohneMutter.id, n).angaben);
  expect(wasUebernommen([{ vorschlag: mutter! }, { vorschlag: { id: "beruf", art: "feld", feld: "beruf", neu: "Geheim" } }], 2)).toEqual(["Mutter", "Beruf", "2 Fotos"]);
  expect(wasUebernommen([{ vorschlag: mutter!, verborgen: true }], 0)).toEqual([]);
  const gezeigt = { ...baum, personen: { a: { ...ohneMutter, id: "a" }, b: { ...ohneMutter, id: "b", lebt: true } } } as Stammbaum;
  const alle = ["a", "b", "c"].map((personId) => ({ zeit, von: "Maria", personId, was: ["Hochzeit"], brief: "geheim" }));
  expect(neuigkeitenFuer(gezeigt, alle)).toEqual([
    { zeit, von: "Maria", personId: "a", was: ["Hochzeit"] },
    { zeit, von: "Maria", personId: "b", was: ["Angaben"] },
  ]);
});

test("Beitrag in Zeilen: was schon im Stammbaum steht, fällt weg", () => {
  const p = { ...ohneMutter, beruf: "Müller" };
  const b: Beitrag = { brief: "a", zeit, personId: p.id, angaben: { ...leereAntwort(), felder: { beruf: "Müller", sterbedatum: "4.5.1922" }, nochJemand: [{ ...LEERE_PERSON, rolle: "vater", vorname: "Karl", geburt: "1800" }] }, bilder: [""] };
  expect(beitragszeilen(p, b)).toEqual(["Sterbedatum: 4. Mai 1922", "Vater: Karl, * 1800", "1 Foto"]);
});
