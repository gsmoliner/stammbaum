import { expect, test } from "vitest";
import { elternVon, familienVon, kinderVon, partnerIds } from "@/model/abfragen";
import type { Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { schlageVor } from "@/model/vorschlaege";
import { baum } from "./muster";

const stamm = startpersonId(baum)!;
const ids = (...wie: Parameters<typeof schlageVor>) => schlageVor(...wie).map((p) => p.id);

test("Vorschläge: zuerst die zuletzt angesehenen, dann Stammperson und nahe Familie, höchstens acht", () => {
  const fremde = Object.keys(baum.personen).filter((id) => id !== stamm).slice(-2);
  const liste = ids(baum, { zuletzt: fremde });
  expect(liste.slice(0, 3)).toEqual([...fremde, stamm]);
  expect(liste).toHaveLength(8);
  expect(new Set(liste).size).toBe(8);

  const p = baum.personen[stamm]!;
  const nahe = new Set([...familienVon(baum, p).flatMap((f) => [...partnerIds(f), ...kinderVon(baum, f).map((k) => k.id)]), ...elternVon(baum, p).map((e) => e.id)]);
  nahe.delete(stamm);
  // Ohne angesehene stehen die Nächsten vor allen anderen.
  expect(ids(baum).slice(1, 1 + Math.min(7, nahe.size)).every((id) => nahe.has(id))).toBe(true);
});

test("Vorschläge: Stammperson auf Wunsch ganz oben, schon Gewählte und Unpassende nie", () => {
  const [fremd] = Object.keys(baum.personen).filter((id) => id !== stamm);
  expect(ids(baum, { zuletzt: [fremd!], stammpersonZuerst: true }).slice(0, 2)).toEqual([stamm, fremd]);
  expect(ids(baum, { zuletzt: [fremd!], ohne: [stamm, fremd!] })).not.toEqual(expect.arrayContaining([stamm]));
  expect(ids(baum, { zuletzt: [fremd!], ohne: [fremd!] })).not.toContain(fremd);
  expect(schlageVor(baum, { passt: (p) => p.geschlecht === "w" }).every((p) => p.geschlecht === "w")).toBe(true);
});

test("Vorschläge: gelöschte Personen und ein leerer Stammbaum stören nicht", () => {
  expect(ids(baum, { zuletzt: ["gibt-es-nicht"] })[0]).toBe(stamm);
  const leer: Stammbaum = { ...baum, personen: {}, familien: {} };
  expect(schlageVor(leer)).toEqual([]);
});
