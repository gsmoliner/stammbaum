import { expect, test } from "vitest";
import { auszug } from "@/model/auszug";
import { speicherePerson } from "@/model/bearbeiten";
import { ausNotiz, istKirchenbuch, mitKirchenbuch, notizOhneQuellen, pruefeLink } from "@/model/kirchenbuch";
import { migriere } from "@/model/migration";
import type { Kirchenbucheintrag, Stammbaum } from "@/model/typen";
import { fuehreZusammen } from "@/model/zusammenfuehren";
import { baum, urheber } from "./muster";

const SEITE = "https://data.matricula-online.eu/de/beispiel/taufbuch-41/?pg=7";
const mit = (b: Stammbaum, id: string, felder: object): Stammbaum => ({ ...b, personen: { ...b.personen, [id]: { ...b.personen[id]!, ...felder } } });

test("Link: nur Internetadressen, fehlendes https ergänzt", () => {
  expect(pruefeLink(` ${SEITE} `)).toBe(SEITE);
  expect(pruefeLink("data.matricula-online.eu/de/x")).toBe("https://data.matricula-online.eu/de/x");
  expect(["", "Taufbuch", "zwei Wörter.at", "javascript:alert(1)//a.b", "JavaScript:alert(1)", "data:text/html,a.b", "file:///a.b", "https://"].map(pruefeLink)).toEqual(Array(8).fill(undefined));
});

test("Kirchenbuch oder andere Quelle", () => {
  expect(istKirchenbuch("Seite 7", SEITE)).toBe(true);
  expect(istKirchenbuch("Trauungsbuch Musterdorf", "https://example.org/1")).toBe(true);
  expect(istKirchenbuch("Profil", "https://www.wikitree.com/wiki/Muster-1")).toBe(false);
  expect(istKirchenbuch("Profil", "https://matricula-online.eu.example.org/")).toBe(false);
});

test("Umstellung holt Links aus der Notiz, die Notiz bleibt", () => {
  const notiz = [
    "Von Hand geschrieben, https://example.org/privat",
    `Quelle (Recherche, sicher): Taufbuch Beispielbach 1860–1875, Seite 41, Nr. 7, ${SEITE}`,
    `Quelle (Recherche, wahrscheinlich): Dasselbe noch einmal, ${SEITE}`,
    "Quelle (Recherche, sicher): Profil, https://www.wikitree.com/wiki/Muster-1",
    "Recherche, noch zu prüfen: Taufbuch, https://data.matricula-online.eu/de/anders",
    "Quelle (Recherche, sicher): Sterbebuch ohne Link",
  ].join("\n");
  const alt = { ...mit(baum, "p_karl", { vertraulich: notiz }), schemaVersion: 6 } as unknown as Parameters<typeof migriere>[0];
  const neu = migriere(alt);
  expect(neu.schemaVersion).toBe(12);
  expect(neu.personen.p_karl).toMatchObject({ vertraulich: notiz, kirchenbuch: [{ link: SEITE, titel: "Taufbuch Beispielbach 1860–1875, Seite 41, Nr. 7" }] });
  expect(neu.personen.p_karl!.kirchenbuch).toHaveLength(1);
  expect(migriere(alt)).toEqual(neu);
  expect(neu.personen.p_ignaz).toEqual(baum.personen.p_ignaz);
  // Einmal entfernt, kommt der Link nicht wieder.
  const ohne = mit(neu, "p_karl", { kirchenbuch: undefined });
  expect(migriere(ohne)).toBe(ohne);
});

test("Personenseite: Sichere Quellen mit eigenem Knopf fehlen in der Notiz, alles andere bleibt", () => {
  const sicher = `Quelle (Recherche, sicher): Taufbuch, Seite 41, ${SEITE}`;
  const rest = [`Quelle (Recherche, wahrscheinlich): Taufbuch, ${SEITE}`, "Quelle (Recherche, sicher): Profil, https://example.org/ohne-knopf", "Quelle (Recherche, sicher): Sterbebuch ohne Link", `Selbst geschrieben, ${SEITE}`].join("\n");
  const kirchenbuch = [{ id: "k", link: SEITE }];
  expect(notizOhneQuellen({ vertraulich: sicher, kirchenbuch })).toBe("");
  expect(notizOhneQuellen({ vertraulich: `${sicher}\n${rest}`, kirchenbuch })).toBe(rest);
  // Wird der Link entfernt, steht die Quelle wieder da.
  expect(notizOhneQuellen({ vertraulich: sicher })).toBe(sicher);
  expect(notizOhneQuellen({})).toBe("");
});

test("Dieselbe Seite nur einmal", () => {
  const p = mitKirchenbuch(baum.personen.p_karl!, ausNotiz(`Quelle (Recherche, sicher): Taufbuch, ${SEITE}`));
  expect(mitKirchenbuch(p, [{ id: "x", link: SEITE }])).toBe(p);
});

test("Gäste: nur bei Verstorbenen, gleich welche Stufe", () => {
  const kirchenbuch: Kirchenbucheintrag[] = [{ id: "k", link: SEITE, titel: "Taufe" }, { id: "b", link: "javascript:alert(1)" }];
  const ereignisse = [{ id: "g", art: "geburt" as const, datum: { text: "1960", art: "genau" as const, von: { j: 1960 } } }];
  const lebend = mit(baum, "p_karl", { kirchenbuch, ereignisse });
  const tot = mit(baum, "p_karl", { kirchenbuch, ereignisse: [...ereignisse, { id: "t", art: "tod" }] });
  for (const lebende of ["name", "daten", "alles"] as const) {
    expect(JSON.stringify(auszug(lebend, new Set(["p_karl"]), 2026, { lebende }))).not.toContain("matricula");
  }
  expect(auszug(tot, new Set(), 2026).personen.p_karl!.kirchenbuch).toEqual([{ id: "k", link: SEITE, titel: "Taufe" }]);
});

test("Zusammenführen: von beiden Geräten, dieselbe Seite nur einmal", () => {
  const trage = (...kirchenbuch: Kirchenbucheintrag[]) => speicherePerson(baum, { ...baum.personen.p_karl!, kirchenbuch }, urheber);
  const hier = trage({ id: "a", link: SEITE }, { id: "b", link: "https://example.org/hier" });
  const dort = trage({ id: "c", link: SEITE }, { id: "d", link: "https://example.org/dort" });
  const { baum: b, streit } = fuehreZusammen(baum, hier, dort, urheber);
  expect(streit).toEqual([]);
  expect(b.personen.p_karl!.kirchenbuch!.map((k) => k.link).sort()).toEqual([SEITE, "https://example.org/dort", "https://example.org/hier"].sort());
  const anders = fuehreZusammen(hier, trage({ id: "a", link: SEITE, titel: "Taufe" }), trage({ id: "a", link: SEITE, titel: "Tod" }), urheber).streit;
  expect(anders).toMatchObject([{ was: "Kirchenbuch", hier: `Taufe · ${SEITE}`, dort: `Tod · ${SEITE}` }]);
});
