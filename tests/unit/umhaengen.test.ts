import { describe, expect, test } from "vitest";
import { elternVon } from "@/model/abfragen";
import { EIGENE_FAMILIE, haengeUm, neuePerson, setzeElternart, setzeWeitereEltern, verknuepfe, verknuepfeKindMit } from "@/model/bearbeiten";
import type { Geschlecht, Stammbaum } from "@/model/typen";
import { baum, verknuepfungsfehler } from "./muster";

const wer = { von: "test", zeit: "2026-01-01T00:00:00Z" };
const neu = (vorname: string, geschlecht: Geschlecht = "u") => neuePerson({ vorname, nachname: "Probe", geschlecht }, wer);
const eltern = (b: Stammbaum, id: string) => elternVon(b, b.personen[id]!).map((p) => p.id);

describe("Kind mit jemand anderem", () => {
  test("ohne Namen hat jedes Kind seine eigene Familie; eine später eingetragene Mutter gilt nur für eines", () => {
    const [a, b, mutter] = [neu("A"), neu("B"), neu("M", "w")];
    let s = verknuepfe(baum, "p_walter", a, "kind", wer, EIGENE_FAMILIE);
    s = verknuepfe(s, "p_walter", b, "kind", wer, EIGENE_FAMILIE);
    s = verknuepfe(s, a.id, mutter, "mutter", wer);
    expect(eltern(s, a.id)).toEqual(["p_walter", mutter.id]);
    expect(eltern(s, b.id)).toEqual(["p_walter"]);
    expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("mit Namen entsteht in einem Schritt eine zweite Partnerschaft, die erste bleibt unberührt", () => {
    const [kind, mutter] = [neu("A"), neu("M", "w")];
    const s = verknuepfeKindMit(baum, "p_walter", kind, mutter, wer);
    expect(eltern(s, kind.id)).toEqual(["p_walter", mutter.id]);
    expect(s.familien.f_walter).toBe(baum.familien.f_walter);
    expect(verknuepfungsfehler(s)).toEqual([]);
  });
});

describe("Kind umhängen", () => {
  test("nur zu einem Elternteil: Geschwister bleiben beim Paar", () => {
    const s = haengeUm(baum, "p_monika", "f_friedrich2", { nurBei: "p_friedrich" }, wer);
    expect(eltern(s, "p_monika")).toEqual(["p_friedrich"]);
    expect(eltern(s, "p_thomas")).toEqual(eltern(baum, "p_thomas"));
    expect(verknuepfungsfehler(s)).toEqual([]);
    const mutter = haengeUm(baum, "p_monika", "f_friedrich2", { nurBei: "p_ingrid" }, wer);
    expect(eltern(mutter, "p_monika")).toEqual(["p_ingrid"]);
    expect(verknuepfungsfehler(mutter)).toEqual([]);
  });

  test("zu einer anderen Partnerschaft, nach dem Geburtsjahr eingereiht", () => {
    const s = haengeUm(baum, "p_monika", "f_friedrich2", { familieId: "f_friedrich1" }, wer);
    expect(eltern(s, "p_monika")).toEqual(eltern(baum, "p_peter"));
    expect(s.familien.f_friedrich2!.kinderIds).not.toContain("p_monika");
    expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("aus der Familie eines Elternteils allein: Sie entfällt, wenn niemand übrig bleibt", () => {
    const allein = haengeUm(baum, "p_monika", "f_friedrich2", { nurBei: "p_friedrich" }, wer);
    const id = allein.personen.p_monika!.elternFamilieId!;
    const s = haengeUm(allein, "p_monika", id, { familieId: "f_friedrich2" }, wer);
    expect(s.familien[id]).toBeUndefined();
    expect(s.personen.p_friedrich!.familienIds).not.toContain(id);
    expect(eltern(s, "p_monika")).toEqual(eltern(baum, "p_monika"));
    expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("zu keinem: ohne Eltern, sonst wie bisher", () => {
    const s = haengeUm(baum, "p_monika", "f_friedrich2", "keine", wer);
    expect(eltern(s, "p_monika")).toEqual([]);
    expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("mit zweitem Elternpaar: Jedes Paar für sich, die Art bleibt beim verbliebenen Elternteil", () => {
    let mit = setzeWeitereEltern(baum, "p_monika", "f_walter", { p_walter: "adoptiv", p_helga: "adoptiv" }, wer);
    mit = setzeElternart(mit, "p_monika", { p_friedrich: "stief" }, wer);

    const erstes = haengeUm(mit, "p_monika", "f_friedrich2", { nurBei: "p_friedrich" }, wer);
    expect(eltern(erstes, "p_monika")).toEqual(["p_friedrich"]);
    expect(erstes.personen.p_monika!.weitereElternFamilieId).toBe("f_walter");
    expect(erstes.personen.p_monika!.elternArt).toEqual({ p_friedrich: "stief", p_walter: "adoptiv", p_helga: "adoptiv" });

    const zweites = haengeUm(mit, "p_monika", "f_walter", { nurBei: "p_walter" }, wer);
    const familie = zweites.familien[zweites.personen.p_monika!.weitereElternFamilieId!]!;
    expect([familie.partner1Id, familie.partner2Id, familie.kinderIds]).toEqual(["p_walter", undefined, []]);
    expect(eltern(zweites, "p_monika")).toEqual(eltern(baum, "p_monika"));
    expect(zweites.personen.p_monika!.elternArt).toEqual({ p_friedrich: "stief", p_walter: "adoptiv" });

    // Dorthin, wo es schon als zweites Paar steht: Das zählt dann nur einmal.
    const zusammen = haengeUm(mit, "p_monika", "f_friedrich2", { familieId: "f_walter" }, wer);
    expect(zusammen.personen.p_monika!.elternFamilieId).toBe("f_walter");
    expect(zusammen.personen.p_monika!.weitereElternFamilieId).toBeUndefined();
    expect(zusammen.familien.f_walter!.kinderIds.filter((k) => k === "p_monika")).toHaveLength(1);
    for (const s of [erstes, zweites, zusammen]) expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("Unpassendes ändert nichts", () => {
    expect(haengeUm(baum, "p_monika", "f_walter", { nurBei: "p_walter" }, wer)).toBe(baum);
    expect(haengeUm(baum, "p_monika", "f_friedrich2", { familieId: "f_friedrich2" }, wer)).toBe(baum);
  });
});
