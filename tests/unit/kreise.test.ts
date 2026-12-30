import { describe, expect, test } from "vitest";
import { elternVon } from "@/model/abfragen";
import { berechneBaum } from "@/model/baumlayout";
import { haengeUm, kinderMitPlatz, moeglicheVerwandte, neuePerson, verknuepfe } from "@/model/bearbeiten";
import { ergaebeKreis, kreisschluesse, ohneKreise } from "@/model/kreise";
import { findeLuecken } from "@/model/luecken";
import type { Stammbaum } from "@/model/typen";
import { baum, urheber, verknuepfungsfehler } from "./muster";

const wer = { von: "test", zeit: urheber.zeit };
const p = (id: string, b: Stammbaum = baum) => b.personen[id]!;

/** Franz ist Marias Vater und stünde hier zugleich als ihr Kind da, etwa aus einer fehlerhaften Datei. */
const imKreis: Stammbaum = {
  ...baum,
  personen: { ...baum.personen, p_franz: { ...p("p_franz"), elternFamilieId: "f_karl" } },
  familien: { ...baum.familien, f_karl: { ...baum.familien.f_karl!, kinderIds: [...baum.familien.f_karl!.kinderIds, "p_franz"] } },
};

describe("Niemand wird sein eigener Vorfahr", () => {
  test("„+ Kind“: Die Eltern der eingetragenen Partnerin stehen nicht zur Auswahl", () => {
    const ids = moeglicheVerwandte(baum, p("p_karl"), "kind", p("p_maria")).map((x) => x.id);
    expect(ids).not.toContain("p_franz");
    expect(ids).not.toContain("p_anna");
    expect(ids).not.toContain("p_johann");
    // Andere ohne Eltern bleiben wählbar.
    expect(ids).toContain("p_ignaz");
  });

  test("Als Vater scheiden auch die Nachkommen der Geschwister aus, denn der neue Elternteil gilt für alle", () => {
    const [a, b, enkel] = ["A", "B", "C"].map((vorname) => neuePerson({ vorname, nachname: "Probe", geschlecht: "m" }, wer));
    let s = verknuepfe(baum, "p_ignaz", a!, "kind", wer);
    s = verknuepfe(s, "p_ignaz", b!, "kind", wer, p(a!.id, s).elternFamilieId);
    s = verknuepfe(s, b!.id, enkel!, "kind", wer);
    const ids = moeglicheVerwandte(s, p(a!.id, s), "vater").map((x) => x.id);
    expect(ids).not.toContain(b!.id);
    expect(ids).not.toContain(enkel!.id);
    expect(kinderMitPlatz(s, p(enkel!.id, s)).map((x) => x.id)).not.toContain(a!.id);
  });

  test("Das Modell lässt es auch dann nicht zu, wenn die Auswahl es einmal täte", () => {
    expect(ergaebeKreis(baum, ["p_karl", "p_maria"], ["p_franz"])).toBe(true);
    expect(ergaebeKreis(baum, ["p_karl", "p_maria"], ["p_ignaz"])).toBe(false);
    expect(() => verknuepfe(baum, "p_karl", p("p_franz"), "kind", wer, "f_karl")).toThrow("eigener Vorfahr");
    expect(() => verknuepfe(baum, "p_franz", p("p_friedrich"), "vater", wer)).toThrow("eigener Vorfahr");
    // Umhängen zum eigenen Sohn: Es bleibt, wie es war.
    expect(haengeUm(baum, "p_karl", "f_johann", { nurBei: "p_friedrich" }, wer)).toBe(baum);
    expect(haengeUm(baum, "p_karl", "f_johann", { familieId: "f_friedrich2" }, wer)).toBe(baum);
  });

  test("Ein Kreis, der schon da ist: Der Stammbaum wird trotzdem gezeichnet und die Stelle gemeldet", () => {
    expect(verknuepfungsfehler(imKreis)).toEqual([]);
    expect(kreisschluesse(baum)).toEqual([]);
    expect(ohneKreise(baum)).toBe(baum);
    const [schluss, ...weitere] = kreisschluesse(imKreis);
    expect(weitere).toEqual([]);
    expect(schluss?.familieId && ["f_karl", "f_franz1"].includes(schluss.familieId)).toBe(true);
    expect(kreisschluesse(ohneKreise(imKreis))).toEqual([]);
    // Nur zum Zeichnen; die Daten bleiben, wie sie sind.
    expect(elternVon(imKreis, p("p_franz", imKreis))).toHaveLength(2);
    for (const id of ["p_karl", "p_franz", "p_maria", "p_friedrich"]) {
      expect(berechneBaum(imKreis, id, { mitPartnern: true }).kaesten.some((k) => k.personId === id)).toBe(true);
    }
    const funde = findeLuecken(imKreis).filter((f) => f.gruppe === "Eltern und Kinder vertauscht");
    expect(funde).toHaveLength(1);
    expect(funde[0]!.text).toContain("„Falsch zugeordnet?“");
    expect(findeLuecken(baum).some((f) => f.gruppe === "Eltern und Kinder vertauscht")).toBe(false);
  });

  test("Bei sich selbst als Elternteil eingetragen", () => {
    const selbst: Stammbaum = {
      ...baum,
      personen: { ...baum.personen, p_johann: { ...p("p_johann"), elternFamilieId: "f_johann" } },
      familien: { ...baum.familien, f_johann: { ...baum.familien.f_johann!, kinderIds: [...baum.familien.f_johann!.kinderIds, "p_johann"] } },
    };
    expect(berechneBaum(selbst, "p_johann", { mitPartnern: true }).kaesten.length).toBeGreaterThan(1);
    expect(findeLuecken(selbst).find((f) => f.gruppe === "Eltern und Kinder vertauscht")?.text).toContain("Steht bei sich selbst");
  });
});
