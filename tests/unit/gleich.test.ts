import { expect, test } from "vitest";
import { gleich } from "@/lib/gleich";

test("die Reihenfolge der Felder zählt nicht, die in Listen schon", () => {
  expect(gleich({ a: 1, b: { c: [1, 2], d: "" } }, { b: { d: "", c: [1, 2] }, a: 1 })).toBe(true);
  expect(gleich([1, 2], [2, 1])).toBe(false);
  expect(gleich([{ id: "x", n: 1 }], [{ n: 1, id: "x" }])).toBe(true);
});

test("Unterschiede bleiben Unterschiede", () => {
  expect(gleich({ a: "" }, { a: "x" })).toBe(false);
  expect(gleich({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  expect(gleich({ a: 1 }, { a: 1, b: undefined })).toBe(true);
  expect(gleich([], {})).toBe(false);
  expect(gleich([1], [1, undefined])).toBe(false);
  expect(gleich(undefined, null)).toBe(false);
});
