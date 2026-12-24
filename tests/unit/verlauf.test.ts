import { expect, test } from "vitest";
import { aendereFamilie, loeschePerson, neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { aendereFoto, fuegeFotosHinzu, loescheFoto } from "@/model/fotos";
import { offenerPapierkorb } from "@/model/papierkorb";
import type { Stammbaum } from "@/model/typen";
import { erreichbar, protokolliere, zurueckZu } from "@/model/verlauf";
import { pruefeStammbaum } from "@/speicher/ablage";
import { baum, urheber, verknuepfungsfehler } from "./muster";

function inhalt({ personen, familien, medien, meta }: Stammbaum) {
  const ohne = (d: Record<string, object>) => Object.fromEntries(Object.entries(d).map(([id, x]) => [id, { ...x, rev: 0, geaendert: "", geaendertVon: "" }]));
  return { personen: ohne(personen), familien: ohne(familien), medien: ohne(medien), stammperson: meta.stammpersonId };
}

const mit = (stand: Stammbaum, text: string, wandle: (b: Stammbaum) => Stammbaum) => protokolliere(stand, wandle(stand), urheber, text);

/** Sechs verschiedene Änderungen hintereinander; `staende[i]` ist der Stand nach i Änderungen. */
function folge() {
  const familie = Object.values(baum.familien).find((f) => f.partner1Id && f.partner2Id && f.kinderIds.length > 1)!;
  const kind = neuePerson({ vorname: "Lena", geschlecht: "w" }, urheber);
  const staende = [baum];
  const tu = (text: string, wandle: (b: Stammbaum) => Stammbaum) => staende.push(mit(staende.at(-1)!, text, wandle));
  tu("Gespeichert", (b) => speicherePerson(b, { ...b.personen.p_maria!, beruf: "Lehrerin", notiz: undefined }, urheber));
  tu("Lena hinzugefügt", (b) => verknuepfe(b, "p_maria", kind, "kind", urheber));
  tu("Foto hinzugefügt", (b) => fuegeFotosHinzu(b, [{ id: "m_1", dateiname: "bild.jpg", personId: "p_maria" }], urheber));
  tu("Gespeichert", (b) => aendereFamilie(b, familie.id, { ...familie, kinderIds: familie.kinderIds.toReversed(), entfernt: [familie.partner1Id!] }, urheber));
  tu("p_maria gelöscht", (b) => loeschePerson(b, "p_maria", urheber));
  tu("Foto gelöscht", (b) => loescheFoto(b, "m_1", urheber));
  return { staende, kind, familie };
}

test("jeder frühere Stand lässt sich genau wiederherstellen, auch der jeweils spätere", () => {
  const { staende, kind } = folge();
  const ende = staende.at(-1)!;
  expect(ende.verlauf).toHaveLength(6);
  for (let i = 0; i < 6; i++) {
    const stand = mit(ende, "Zurück", (b) => zurueckZu(b, i - 1, urheber));
    expect(inhalt(stand)).toEqual(inhalt(staende[i]!));
    expect(verknuepfungsfehler(stand)).toEqual([]);
    expect(stand.verlauf).toHaveLength(7);
    // Der Schritt zurück ist selbst eine Änderung und lässt sich ebenso zurücknehmen.
    expect(inhalt(mit(stand, "Zurück", (b) => zurueckZu(b, 5, urheber)))).toEqual(inhalt(ende));
  }
  const ganz = zurueckZu(ende, -1, urheber);
  const imKorb = offenerPapierkorb(ganz, urheber.zeit).map((e) => (e.daten as { person?: { id: string } }).person?.id);
  expect(imKorb).toContain(kind.id);
  expect(imKorb).not.toContain("p_maria");
  // Unberührtes bleibt derselbe Datensatz, sonst gälte alles als geändert.
  expect(Object.keys(baum.personen).filter((id) => ganz.personen[id] === ende.personen[id]).length).toBeGreaterThan(10);
});

test("Einträge nennen Person, Felder und Werte", () => {
  const { staende } = folge();
  const [maria, lena, , familie, , foto] = staende.at(-1)!.verlauf;
  expect(maria!.text).toBe("Maria Muster geändert");
  expect(maria!.details).toHaveLength(2);
  expect(maria!.details).toEqual(expect.arrayContaining(["Lebensgeschichte", expect.stringMatching(/^Beruf: .* → Lehrerin$/)]));
  expect(lena!.personen).toContain("p_maria");
  expect(familie!.text).toMatch(/^Familie von .* geändert$/);
  expect(foto!.geloescht).toEqual(["m_1"]);

  const geburt = baum.personen.p_maria!.ereignisse.find((e) => e.art === "geburt")!;
  const anders = mit(baum, "Gespeichert", (b) => speicherePerson(b, { ...b.personen.p_maria!, ereignisse: b.personen.p_maria!.ereignisse.map((e) => (e === geburt ? { ...e, ort: "Anderswo" } : e)) }, urheber));
  expect(anders.verlauf.at(-1)!.details).toEqual([expect.stringMatching(/^Geburt: .* → .*Anderswo$/)]);
});

test("Speichern ohne Änderung und bloße Ortslagen erscheinen nicht", () => {
  expect(mit(baum, "Gespeichert", (b) => speicherePerson(b, b.personen.p_maria!, urheber)).verlauf).toEqual([]);
  const umgereiht = baum.personen.p_maria!.ereignisse.map((e) => Object.fromEntries([...Object.entries({ ...e, notiz: e.notiz }).reverse()]) as unknown as typeof e);
  expect(mit(baum, "Gespeichert", (b) => speicherePerson(b, { ...b.personen.p_maria!, ereignisse: umgereiht }, urheber)).verlauf).toEqual([]);
  expect(mit(baum, "Orte", (b) => ({ ...b, orte: { x: { name: "X", quelle: "hand" } } })).verlauf).toEqual([]);
});

test("ältere Rückwege fallen weg, wenn der Verlauf zu groß wird", () => {
  let stand = baum;
  for (let i = 0; i < 12; i++) stand = mit(stand, `Nr. ${i}`, (b) => speicherePerson(b, { ...b.personen.p_maria!, notiz: `${i}`.padEnd(50_000, "x") }, urheber));
  expect(stand.verlauf).toHaveLength(12);
  expect(JSON.stringify(stand.verlauf).length).toBeLessThan(420_000);
  const ab = stand.verlauf.findIndex((e) => e.zurueck);
  expect(ab).toBeGreaterThan(0);
  expect(erreichbar(stand.verlauf, ab - 1)).toBe(true);
  expect(erreichbar(stand.verlauf, ab - 2)).toBe(false);
  expect(zurueckZu(stand, ab - 2, urheber)).toBe(stand);
  expect(zurueckZu(stand, ab - 1, urheber).personen.p_maria!.notiz).toMatch(new RegExp(`^${ab - 1}x`));
});

test("älterer Aufbau wird gehoben, ohne dass etwas verloren geht", () => {
  const eintrag = (zeit: string, art: string, id: string) => ({ zeit, von: "x@example.org", art, id });
  const alt = { ...baum, schemaVersion: 1, verlauf: [eintrag("a", "geaendert", "p_maria"), eintrag("a", "neu", "m_1"), eintrag("b", "geloescht", "m_2")] };
  const neu = pruefeStammbaum(alt);
  expect(neu).toEqual({
    ...baum,
    verlauf: [
      { zeit: "a", von: "x@example.org", text: "Geändert", personen: ["p_maria"] },
      { zeit: "b", von: "x@example.org", text: "Geändert", personen: [], geloescht: ["m_2"] },
    ],
  });
  expect(pruefeStammbaum(JSON.parse(JSON.stringify(neu)))).toEqual(neu);
  const mitFoto = fuegeFotosHinzu(neu, [{ id: "m_3", dateiname: "b.jpg", personId: "p_maria" }], urheber);
  expect(protokolliere(mitFoto, aendereFoto(mitFoto, "m_3", { titel: "Fest", personIds: ["p_maria"], hauptfotoVon: [] }, urheber), urheber, "Gespeichert").verlauf.at(-1)!.text).toBe("Foto Fest geändert");
});
