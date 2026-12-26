import { expect, test } from "vitest";
import { nurAnsicht } from "@/lib/fassung";

test("Von selbst neu geladen wird nur auf Seiten zum Ansehen", () => {
  for (const hash of ["", "#/", "#/person/p1", "#/baum", "#/baum/alle?poster=1", "#/faecher/p1", "#/mehr", "#/verwandt/p1/p2"]) expect(nurAnsicht(hash), hash).toBe(true);
  for (const hash of ["#/person/p1/bearbeiten", "#/einstellungen", "#/daten", "#/fotos", "#/einlesen", "#/vorschlagen/p1", "#/teilen", "#/pruefliste", "#/diashow", "#/film", "#/geburtstage", "#/e/geheim", "#/neue-seite"]) {
    expect(nurAnsicht(hash), hash).toBe(false);
  }
});
