import { expect, test } from "vitest";
import { familienVon, partnerIds } from "@/model/abfragen";
import { neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { trageHeiratEin } from "@/model/heirat";
import type { Stammbaum } from "@/model/typen";
import { baum, urheber, verknuepfungsfehler } from "./muster";

const person = (vorname: string, geschlecht: "m" | "w") => neuePerson({ vorname, geschlecht }, urheber);

/** Vater mit zwei Kindern, Mutter nicht eingetragen; danach kommt die Partnerin dazu, verheiratet und mit eigenem Kind. */
function aufbau() {
  const [vater, mutter, eins, zwei, drei] = [person("Vater", "m"), person("Mutter", "w"), person("Eins", "w"), person("Zwei", "m"), person("Drei", "w")];
  let b: Stammbaum = speicherePerson(baum, vater, urheber);
  b = verknuepfe(b, vater.id, eins, "kind", urheber);
  b = verknuepfe(b, vater.id, zwei, "kind", urheber);
  b = verknuepfe(b, vater.id, mutter, "partner", urheber);
  const paar = familienVon(b, b.personen[mutter.id]!)[0]!.id;
  b = trageHeiratEin(b, paar, urheber, { datum: "1950" });
  b = verknuepfe(b, vater.id, drei, "kind", urheber, paar);
  return { b, paar, vater, mutter, eins, zwei, drei };
}

test("Die Partnerin des Vaters als Mutter eintragen ergibt kein zweites Paar, die Heirat und alle Kinder bleiben", () => {
  const { b, paar, vater, mutter, eins, zwei, drei } = aufbau();
  const neu = verknuepfe(b, eins.id, mutter, "mutter", urheber);
  const gemeinsame = familienVon(neu, neu.personen[vater.id]!);
  expect(gemeinsame.map((f) => f.id)).toEqual([paar]);
  expect(partnerIds(gemeinsame[0]!)).toEqual([vater.id, mutter.id]);
  expect(gemeinsame[0]!.ereignisse[0]).toMatchObject({ art: "heirat", datum: { text: "1950" } });
  expect([...gemeinsame[0]!.kinderIds].sort()).toEqual([eins.id, zwei.id, drei.id].sort());
  expect(neu.personen[mutter.id]!.familienIds).toEqual([paar]);
  expect(verknuepfungsfehler(neu)).toEqual([]);
});

test("Notizen beider Familien bleiben; wer noch kein Paar ist, kommt wie bisher in die vorhandene Familie", () => {
  const { b, paar, mutter, eins } = aufbau();
  const allein = b.personen[eins.id]!.elternFamilieId!;
  const mit = { ...b, familien: { ...b.familien, [allein]: { ...b.familien[allein]!, notiz: "vom Vater" }, [paar]: { ...b.familien[paar]!, notiz: "vom Paar" } } };
  expect(verknuepfe(mit, eins.id, mutter, "mutter", urheber).familien[paar]!.notiz).toBe("vom Paar\n\nvom Vater");

  const andere = person("Andere", "w");
  const neu = verknuepfe(b, eins.id, andere, "mutter", urheber);
  expect(neu.personen[eins.id]!.elternFamilieId).toBe(allein);
  expect(partnerIds(neu.familien[allein]!)).toContain(andere.id);
  expect(verknuepfungsfehler(neu)).toEqual([]);
});
