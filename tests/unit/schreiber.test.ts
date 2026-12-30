import { expect, test } from "vitest";
import type { Stammbaum } from "@/model/typen";
import { Konflikt, pruefeStammbaum, Unlesbar, type Ablage } from "@/speicher/ablage";
import { Schreiber, type Speicherstand } from "@/speicher/schreiber";
import { baum } from "./muster";

const fassung = (titel: string): Stammbaum => ({ ...baum, meta: { ...baum.meta, titel } });
const warte = () => new Promise((fertig) => setTimeout(fertig, 5));

function aufbau() {
  let nummer = 1;
  let inhalt = fassung("Anfang");
  const geschrieben: string[] = [];
  const steuerung = { kaputt: false };
  const ablage: Ablage = {
    lade: async () => ({ baum: inhalt, version: String(nummer) }),
    async speichere(neu, version) {
      await Promise.resolve();
      if (steuerung.kaputt) throw new Error("Speicher voll");
      if (version !== String(nummer)) throw new Konflikt();
      inhalt = neu;
      geschrieben.push(neu.meta.titel);
      return String(++nummer);
    },
  };
  const schreiber = new Schreiber(ablage, "1");
  const staende: Speicherstand[] = [];
  schreiber.beobachte((s) => staende.push(s));
  return { ablage, schreiber, staende, geschrieben, steuerung };
}

test("rasche Änderungen: nur die letzte wird nachgeschrieben", async () => {
  const { schreiber, geschrieben, staende } = aufbau();
  for (const t of ["a", "b", "c"]) schreiber.speichere(fassung(t));
  await warte();
  expect(geschrieben).toEqual(["a", "c"]);
  expect(staende).toEqual(["speichert", "gespeichert"]);
});

test("nach einem Fehler bleibt die Änderung erhalten", async () => {
  const { schreiber, geschrieben, staende, steuerung } = aufbau();
  steuerung.kaputt = true;
  schreiber.speichere(fassung("a"));
  await warte();
  expect(staende.at(-1)).toBe("fehler");
  steuerung.kaputt = false;
  schreiber.nochmal();
  await warte();
  expect(geschrieben).toEqual(["a"]);
  expect(staende.at(-1)).toBe("gespeichert");
});

test("fremde Fassung wird erst auf Wunsch ersetzt", async () => {
  const { ablage, schreiber, geschrieben, staende } = aufbau();
  await ablage.speichere(fassung("fremd"), "1");
  schreiber.speichere(fassung("a"));
  await warte();
  schreiber.speichere(fassung("b"));
  await warte();
  expect(staende.at(-1)).toBe("konflikt");
  expect(geschrieben).toEqual(["fremd"]);
  await schreiber.ersetzeAndereFassung();
  expect(geschrieben).toEqual(["fremd", "b"]);
  expect(staende.at(-1)).toBe("gespeichert");
});

test("unbekannter Aufbau wird abgelehnt", () => {
  expect(pruefeStammbaum(baum)).toBe(baum);
  for (const daten of [null, {}, { ...baum, schemaVersion: 13 }]) expect(() => pruefeStammbaum(daten)).toThrow(Unlesbar);
});

test("ein anderes Fenster hat gespeichert: nach dem Übernehmen geht es ohne Konflikt weiter", async () => {
  const { ablage, schreiber, geschrieben, staende } = aufbau();
  const version = await ablage.speichere(fassung("anderes Fenster"), "1");
  schreiber.speichere(fassung("a"));
  await warte();
  expect([schreiber.imKonflikt, schreiber.ruhig]).toEqual([true, false]);
  schreiber.setzeFort(version);
  expect([schreiber.imKonflikt, schreiber.ruhig, schreiber.fassung]).toEqual([false, true, version]);
  schreiber.speichere(fassung("beides"));
  await warte();
  expect(geschrieben).toEqual(["anderes Fenster", "beides"]);
  expect(staende.at(-1)).toBe("gespeichert");
});
