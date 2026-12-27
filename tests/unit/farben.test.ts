/// <reference types="node" />
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { PROFILE } from "@/lib/anzeige";

const css = readFileSync("src/index.css", "utf8");
const satz = (profil: string): Record<string, string> =>
  Object.fromEntries([...css.split(`[data-farben="${profil}"] {`)[1]!.split("}")[0]!.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((t) => [t[1], t[2]]));

/** Kontrast nach WCAG 2. */
function kontrast(a: string, b: string): number {
  const hell = (f: string) =>
    [1, 3, 5]
      .map((i) => parseInt(f.slice(i, i + 2), 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i]!, 0);
  const [x, y] = [hell(a), hell(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

const GRUENDE = ["background", "card", "leiste", "muted"];
const SCHRIFT: [string, string[]][] = [
  ["foreground", [...GRUENDE, "popover", "secondary", "accent", "warten", "neues", "gefahr", "mann", "frau", "neutral", "baumflaeche"]],
  ["muted-foreground", [...GRUENDE, "accent", "baumflaeche"]],
  ["primary", [...GRUENDE, "accent"]],
  ["primary-foreground", ["primary"]],
  ["accent-foreground", ["accent"]],
  ["destructive", ["background", "card"]],
  ["destructive-foreground", ["destructive"]],
];
const LINIEN: [string, string[]][] = [
  ["input", ["background", "card"]],
  ["baumlinie", ["baumflaeche"]],
  ["mann-rand", ["baumflaeche", "mann", "card"]],
  ["frau-rand", ["baumflaeche", "frau", "card"]],
  ["neutral-rand", ["baumflaeche", "neutral"]],
  ["neues-rand", ["baumflaeche", "neues", "card"]],
  ["vaterseite", ["baumflaeche", "card"]],
  ["mutterseite", ["baumflaeche", "card"]],
  ["beideseiten", ["baumflaeche", "card"]],
];

test.each(PROFILE)("Farbprofil %s: vollständig, Schrift und Linien gut erkennbar", (profil) => {
  const farben = satz(profil);
  expect(Object.keys(farben).sort()).toEqual(Object.keys(satz("hell")).sort());
  const zuSchwach = [
    ...SCHRIFT.map((p) => [...p, 4.5] as const),
    ...LINIEN.map((p) => [...p, 3] as const),
  ].flatMap(([vorn, gruende, mindestens]) =>
    gruende.map((g) => [`${vorn} auf ${g}`, kontrast(farben[vorn]!, farben[g]!), mindestens] as const).filter(([, k, m]) => k < m).map(([n, k]) => `${n}: ${k.toFixed(2)}`),
  );
  expect(zuSchwach).toEqual([]);
});
