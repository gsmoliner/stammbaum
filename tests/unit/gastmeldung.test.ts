import { expect, test } from "vitest";
import { ereignis, familienVon, istVerstorben, partnerIn } from "@/model/abfragen";
import { begonnen, personAus } from "@/model/anfang";
import { beitragszeilen, mitEigenen, wasUebernommen } from "@/model/beitrag";
import { bisher, fragenAn, JA, LEERE_ZEILE, leereAntwort, liesAntwort, uebernimm, vorschlaege, type Ehe, type Personenantwort, type Vorschlag } from "@/model/ergaenzung";
import { laufe, moegliche, vorgewaehlt, type Sendung } from "@/model/mitbau";
import { LEERE_PERSON } from "@/model/nochjemand";
import { beschreibe } from "@/model/vorschlagstext";
import type { Stammbaum } from "@/model/typen";
import { baum, urheber } from "./muster";

const friedrich = baum.personen.p_friedrich!;
const peter = baum.personen.p_peter!;
const ehe = (mehr: Partial<Ehe>): Ehe => ({ ...LEERE_ZEILE, ...mehr });
const antwort = (mehr: Partial<Personenantwort>): Personenantwort => ({ ...leereAntwort(), ...mehr });
const mitIngrid = familienVon(baum, friedrich).find((f) => partnerIn(baum, f, friedrich)?.id === "p_ingrid")!;
const ziel = (v: Vorschlag) => (v.art === "feld" ? undefined : v.ziele[0]?.wert);
const nimmAlle = (stand: Stammbaum, liste: Vorschlag[], personId = "p_friedrich") => uebernimm(stand, personId, liste.map((vorschlag) => ({ vorschlag, ziel: ziel(vorschlag) })), urheber);

test("Scheidung von jemandem, der schon dasteht: ein einziger Vorschlag, auch ohne Datum", () => {
  const liste = vorschlaege(baum, friedrich, antwort({ ehen: [ehe({ familieId: mitIngrid.id, vorname: "Ingrid", nachname: "Muster", geschieden: true })] }));
  expect(liste.map((v) => v.art)).toEqual(["scheidung"]);
  expect(ziel(liste[0]!)).toBe(mitIngrid.id);
  expect(beschreibe(liste[0]!)).toEqual({ titel: "Scheidung", neu: "von Ingrid · Datum unbekannt" });
  const danach = nimmAlle(baum, liste);
  expect(danach.familien[mitIngrid.id]!.ereignisse).toEqual([...mitIngrid.ereignisse, { id: expect.any(String) as string, art: "scheidung" }]);
  // Dasselbe noch einmal ist nichts Neues, ein Datum dazu schon.
  const nochmal = (mehr: Partial<Ehe>) => vorschlaege(danach, danach.personen.p_friedrich!, antwort({ ehen: [ehe({ familieId: mitIngrid.id, geschieden: true, ...mehr })] }));
  expect(nochmal({})).toEqual([]);
  const mitDatum = nimmAlle(danach, nochmal({ scheidungsdatum: "1980", scheidungsort: "Neustadt" }));
  expect(ereignis(mitDatum.familien[mitIngrid.id]!, "scheidung")).toMatchObject({ datum: { text: "1980" }, ort: "Neustadt" });
  expect(mitDatum.familien[mitIngrid.id]!.ereignisse.filter((e) => e.art === "scheidung")).toHaveLength(1);
});

test("Scheidung mit Namen, ohne Namen und von jemandem, der noch fehlt", () => {
  const an = (mehr: Partial<Ehe>) => vorschlaege(baum, friedrich, antwort({ ehen: [ehe({ geschieden: true, ...mehr })] }));
  expect(an({ vorname: "Ingrid" }).map((v) => [v.art, ziel(v)])).toEqual([["scheidung", mitIngrid.id]]);
  // Zwei Ehen und kein Name: Der Eigentümer muss wählen.
  expect(an({})).toMatchObject([{ art: "scheidung", unklar: true }]);
  // Jemand Neues kommt mit Heirat und Scheidung dazu.
  const neu = an({ vorname: "Hedwig", nachname: "Beispiel", scheidungsdatum: "1960" });
  expect(neu.map((v) => v.art)).toEqual(["ehe", "scheidung"]);
  const danach = nimmAlle(baum, neu);
  const f = familienVon(danach, danach.personen.p_friedrich!).find((x) => partnerIn(danach, x, danach.personen.p_friedrich!)?.vorname === "Hedwig")!;
  expect(f.ereignisse.map((e) => e.art)).toEqual(["heirat", "scheidung"]);
  // Ohne die Hochzeit gibt es die Partnerschaft nicht, die geschieden wäre.
  expect(uebernimm(baum, "p_friedrich", [{ vorschlag: neu[1]!, ziel: "neu" }], urheber)).toEqual(baum);
});

test("Verstorben ohne Datum: für die Person selbst und für eine fehlende", () => {
  expect(bisher(peter, "verstorben")).toBeUndefined();
  const liste = vorschlaege(baum, peter, antwort({ felder: { verstorben: JA } }));
  expect(liste.map(beschreibe)).toEqual([{ titel: "Verstorben", neu: "Ja, Datum unbekannt" }]);
  const danach = nimmAlle(baum, liste, "p_peter");
  expect(istVerstorben(danach.personen.p_peter!)).toBe(true);
  expect(vorschlaege(danach, danach.personen.p_peter!, antwort({ felder: { verstorben: JA } }))).toEqual([]);
  // Mit Datum genügt das Datum.
  expect(vorschlaege(baum, peter, antwort({ felder: { verstorben: JA, sterbedatum: "2020" } })).map((v) => v.id)).toEqual(["sterbedatum"]);

  const bruder = antwort({ nochJemand: [{ ...LEERE_PERSON, rolle: "sohn", vorname: "Zeno", verstorben: true }] });
  const [v] = vorschlaege(baum, peter, bruder);
  expect(beschreibe(v!).neu).toBe("Zeno · verstorben");
  const mitZeno = nimmAlle(baum, [v!], "p_peter");
  expect(Object.values(mitZeno.personen).find((p) => p.vorname === "Zeno")!.ereignisse).toMatchObject([{ art: "tod" }]);
  // Der Gast sieht es gleich so.
  const beitrag = { brief: "b", zeit: "2026-12-28T12:00:00.000Z", personId: "p_peter", angaben: bruder };
  expect(istVerstorben(mitEigenen(baum, [beitrag]).baum.personen["eigen-b-0"]!)).toBe(true);
  expect(beitragszeilen(peter, beitrag)).toEqual(["Sohn: Zeno, verstorben"]);
});

test("Was von außen kommt, wird geprüft; ältere Briefe bleiben lesbar", () => {
  const lies = (person: object) => liesAntwort({ schemaVersion: 1, personen: [person] }).personen[0]!;
  expect(lies({ felder: { verstorben: "vielleicht" } }).felder).toEqual({});
  expect(lies({ felder: { verstorben: JA } }).felder).toEqual({ verstorben: JA });
  expect(lies({ ehen: [{ geschieden: "ja", scheidungsdatum: "1980" }] }).ehen).toEqual([]);
  expect(lies({ ehen: [{ geschieden: true, scheidungsdatum: " 1980 " }] }).ehen).toEqual([ehe({ geschieden: true, scheidungsdatum: "1980" })]);
  expect(lies({ ehen: [{ vorname: "Eva" }] }).ehen).toEqual([ehe({ vorname: "Eva" })]);
  expect(lies({ nochJemand: [{ rolle: "bruder", verstorben: true }] }).nochJemand).toMatchObject([{ rolle: "bruder", verstorben: true }]);
});

test("Zeilen für den Gast und „Neu in der Familie“", () => {
  const zeilen = (angaben: Partial<Personenantwort>) => beitragszeilen(friedrich, { brief: "b", zeit: "", personId: "p_friedrich", angaben: antwort(angaben) });
  expect(zeilen({ ehen: [ehe({ vorname: "Ingrid", geschieden: true })] })).toEqual(["Geschieden: von Ingrid"]);
  expect(zeilen({ ehen: [ehe({ vorname: "Eva", datum: "1950", geschieden: true, scheidungsdatum: "1960" })] })).toEqual(["Hochzeit: Eva, 1950", "Geschieden: von Eva, 1960"]);
  expect(zeilen({ felder: { verstorben: JA } })).toEqual(["Verstorben"]);
  const [v] = vorschlaege(baum, friedrich, antwort({ ehen: [ehe({ vorname: "Ingrid", geschieden: true })] }));
  expect(wasUebernommen([{ vorschlag: v! }], 0)).toEqual(["Scheidung"]);
});

test("Mitbau-Link: Scheidung ist vorgewählt, ohne klaren Bezug nicht", () => {
  const brief = (e: Partial<Ehe>): Sendung => ({ brief: "s", zeit: "2026-12-28T12:00:00.000Z", personId: "p_friedrich", angaben: antwort({ ehen: [ehe({ geschieden: true, ...e })] }) });
  const klar = laufe(baum, [brief({ familieId: mitIngrid.id, vorname: "Ingrid" })]);
  expect(klar.punkte).toMatchObject([{ titel: "Scheidung", art: "neu", ziel: mitIngrid.id }]);
  const nimm = moegliche(klar.punkte, new Set(klar.punkte.filter(vorgewaehlt).map((p) => p.id)));
  const danach = laufe(baum, [brief({ familieId: mitIngrid.id, vorname: "Ingrid" })], { nimm, wer: urheber }).baum;
  expect(ereignis(danach.familien[mitIngrid.id]!, "scheidung")).toBeDefined();
  expect(laufe(baum, [brief({})]).punkte.map(vorgewaehlt)).toEqual([false]);
});

test("Ergänzungslink fragt nach der Scheidung nur, wo es die Hochzeitsfrage nicht gibt", () => {
  const f = fragenAn(baum, friedrich);
  expect(f.felder).not.toContain("verstorben");
  expect(!!f.scheidung && f.ehen).toBe(false);
  const mitAllem = { ...baum, familien: Object.fromEntries(Object.entries(baum.familien).map(([id, x]) => [id, { ...x, ereignisse: [{ id: `h${id}`, art: "heirat" as const, datum: { art: "genau" as const, text: "1950", von: { j: 1950 } }, ort: "Musterdorf" }] }])) };
  expect(fragenAn(mitAllem, friedrich)).toMatchObject({ ehen: false, scheidung: true });
});

test("Geführter Anfang: verstorben auch ohne Datum", () => {
  const p = personAus({ nachname: "Muster" }, { vorname: "Zeno", verstorben: true }, urheber);
  expect(p.ereignisse).toMatchObject([{ art: "tod" }]);
  expect(begonnen({ verstorben: true })).toBe(true);
});
