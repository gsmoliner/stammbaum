import { expect, test } from "vitest";
import { exportiereGedcom } from "@/gedcom/export";
import { importiereGedcom } from "@/gedcom/import";
import { kurzName, vollerName } from "@/model/abfragen";
import { auszug } from "@/model/auszug";
import { speicherePerson } from "@/model/bearbeiten";
import { migriere } from "@/model/migration";
import { nameMitGeburtsname } from "@/model/namen";
import { suchePersonen } from "@/model/suche";
import type { Person, Stammbaum } from "@/model/typen";
import { zurueckZu } from "@/model/verlauf";
import { nimmVulgoZurueck, trenneVulgo, VULGO_TEXT, vulgonamen, vulgoUebernahmen } from "@/model/vulgo";
import { fuehreZusammen } from "@/model/zusammenfuehren";
import { baum, urheber } from "./muster";

const mit = (id: string, felder: Partial<Person>, b: Stammbaum = baum) => speicherePerson(b, { ...b.personen[id]!, ...felder }, urheber);
const alt = (b: Stammbaum) => ({ ...b, schemaVersion: 7 }) as unknown as Parameters<typeof migriere>[0];

test("trennt den Hofnamen ab, Unklares bleibt stehen", () => {
  expect(trenneVulgo("Muster vlg. Hofbauer")).toEqual({ nachname: "Muster", vulgoname: "Hofbauer" });
  expect(trenneVulgo("Muster vlg.Ober K.")).toEqual({ nachname: "Muster", vulgoname: "Ober K." });
  expect(trenneVulgo("Muster vulgo Hofbauer")).toEqual({ nachname: "Muster", vulgoname: "Hofbauer" });
  expect(trenneVulgo("von Muster (vlg. Hofbauer)")).toEqual({ nachname: "von Muster", vulgoname: "Hofbauer" });
  expect(trenneVulgo("vlg. Hofbauer")).toEqual({ nachname: "", vulgoname: "Hofbauer" });
  for (const name of ["Muster", "Vlgar", "Muster vlg.", "Muster v. Hofbauer", "Muster vlg. Hofbauer, geb. Beispiel", "Muster vlg. Hofbauer 78", "Muster vlg. A vlg. B", "Muster vlg. Hofbauer verh. Probst"]) {
    expect(trenneVulgo(name)).toBeUndefined();
  }
});

test("Umstellung: überall dasselbe Ergebnis, im Verlauf, einzeln und ganz zurücknehmbar", () => {
  const vorher = mit("p_maria", { nachname: "Muster vlg. Hofbauer", notiz: "Kam vom vlg. Hofbauer." }, mit("p_karl", { nachname: "Muster vlg. Linde" }));
  const neu = migriere(alt(vorher));
  expect(JSON.stringify(migriere(alt(JSON.parse(JSON.stringify(vorher)) as Stammbaum)))).toBe(JSON.stringify(neu));
  expect(neu.personen.p_maria).toMatchObject({ nachname: "Muster", vulgoname: "Hofbauer", notiz: "Kam vom vlg. Hofbauer." });
  expect(neu.verlauf.at(-1)).toMatchObject({ text: VULGO_TEXT, von: "lokal" });
  // Darf nicht jünger wirken als eine echte Änderung, sonst zählte die Ampel es als ungesichert.
  expect(neu.verlauf.at(-1)!.zeit).toBe(vorher.meta.geaendert);
  const { liste } = vulgoUebernahmen(neu);
  expect(liste.map((u) => [u.person.id, u.vorher, u.stand])).toEqual([["p_maria", "Muster vlg. Hofbauer", "uebernommen"], ["p_karl", "Muster vlg. Linde", "uebernommen"]]);

  const eines = nimmVulgoZurueck(neu, liste[0]!, urheber);
  expect(eines.personen.p_maria).toMatchObject({ nachname: "Muster vlg. Hofbauer", vulgoname: undefined });
  expect(vulgoUebernahmen(eines).liste.map((u) => u.stand)).toEqual(["zurueckgenommen", "uebernommen"]);
  expect(vulgoUebernahmen(mit("p_karl", { vulgoname: "Lindner" }, neu)).liste[1]!.stand).toBe("geaendert");
  expect(migriere(eines)).toBe(eines);

  const ganz = zurueckZu(neu, neu.verlauf.length - 2, urheber);
  expect(ganz.personen.p_karl!.nachname).toBe("Muster vlg. Linde");
  expect(ganz.personen.p_karl).not.toHaveProperty("vulgoname");
});

test("ohne Hofnamen ändert die Umstellung nichts", () => {
  expect(migriere(alt(baum))).toEqual(baum);
  expect(vulgoUebernahmen(baum).liste).toEqual([]);
});

test("Anzeige, Suche und Hofliste", () => {
  const stand = mit("p_maria", { vulgoname: "Zwetschkenhof" });
  const p = stand.personen.p_maria!;
  expect(kurzName(p)).toBe(`${kurzName(baum.personen.p_maria!)} vlg. Zwetschkenhof`);
  expect(vollerName(p)).toMatch(/ vlg\. Zwetschkenhof$/);
  expect(nameMitGeburtsname({ ...p, namen: [{ id: "n", name: "Beispiel", anlass: "heirat" }], weitereNamen: ["geb. Muster"] })).toMatch(/ Beispiel vlg\. Zwetschkenhof, geb\.\u00A0Muster$/);
  for (const text of ["Maria Zwetschkenhof", "vlg. Zwetschkenhof", "Maria Muster vlg. Zwetschkenhof", "Vulgo Zwetschkenhof"]) expect(suchePersonen(stand, text).map((x) => x.id)).toEqual(["p_maria"]);
  // Allein: alle mit Hofnamen. Mit einem Namen, der auch Nachname ist: zuerst der Hof.
  expect(suchePersonen(stand, "vlg.").map((x) => x.id)).toEqual(["p_maria"]);
  expect(suchePersonen(mit("p_rudolf", { vulgoname: "Muster" }), "vlg. Muster")[0]?.id).toBe("p_rudolf");
  expect(vulgonamen(Object.values(mit("p_karl", { vulgoname: "Zwetschkenhof" }, stand).personen))).toEqual([{ name: "Zwetschkenhof", anzahl: 2 }]);
});

test("GED-Datei: hin und zurück; aus WinAhnen gleich ins eigene Feld", () => {
  const stand: Stammbaum = { ...mit("p_karl", { vulgoname: "Hofbauer", weitereNamen: ["geb. Alt"], elternFamilieId: undefined, familienIds: [] }), familien: {}, medien: {} };
  const text = exportiereGedcom({ ...stand, personen: { p_karl: stand.personen.p_karl! } }, "0");
  expect(text).toContain("2 _VULGO Hofbauer\r\n1 NAME vlg. Hofbauer\r\n2 TYPE aka");
  const zurueck = importiereGedcom(text, urheber);
  expect(Object.values(zurueck.baum.personen)[0]).toMatchObject({ nachname: stand.personen.p_karl!.nachname, vulgoname: "Hofbauer", weitereNamen: ["geb. Alt"] });
  expect(zurueck.baum.verlauf).toEqual([]);

  const { baum: neu } = importiereGedcom("0 HEAD\n0 @I1@ INDI\n1 NAME Anna /Muster vlg. Linde/\n2 SURN Muster vlg. Linde\n0 TRLR", urheber);
  expect(Object.values(neu.personen)[0]).toMatchObject({ nachname: "Muster", vulgoname: "Linde" });
  expect(vulgoUebernahmen(neu).liste).toHaveLength(1);
});

test("Gäste sehen den Vulgonamen wie bisher im Namen; verschiedene Änderungen: fragen", () => {
  const stand = mit("p_maria", { vulgoname: "Hofbauer" });
  expect(auszug(stand, new Set(), 2026).personen.p_maria!.vulgoname).toBe("Hofbauer");
  const { streit } = fuehreZusammen(baum, stand, mit("p_maria", { vulgoname: "Hofer" }), { von: "x", zeit: "2026-12-26T12:00:00.000Z" });
  expect(streit).toMatchObject([{ was: "Vulgoname", hier: "Hofbauer", dort: "Hofer" }]);
});
