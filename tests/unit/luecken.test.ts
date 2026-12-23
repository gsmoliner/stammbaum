import { expect, test } from "vitest";
import { buchkapitel } from "@/model/buch";
import { leseDatum } from "@/model/datum";
import { dochZeigen, findeLuecken, passtSo } from "@/model/luecken";
import type { EreignisArt, Person, Stammbaum } from "@/model/typen";
import { baum } from "./muster";

const stichtag = leseDatum("23.12.2026")!;

/** Eltern Anna und Karl, Kind Eva; je Test mit anderen Daten. */
function familie(daten: Record<string, Partial<Record<EreignisArt, string>> & { name?: string; alter?: string }>): Stammbaum {
  const person = (id: string, vorname: string): Person => {
    const { name, alter, ...ereignisse } = daten[id] ?? {};
    return {
      id, rev: 1, geaendert: "", geaendertVon: "", vorname: name ?? vorname, nachname: "Muster", geschlecht: "u", medienIds: [],
      familienIds: id === "anna" || id === "karl" ? ["f"] : [],
      ...(id === "eva" && { elternFamilieId: "f" }),
      ereignisse: Object.entries(ereignisse).map(([art, text]) => ({
        id: `${id}-${art}`, art: art as EreignisArt, datum: leseDatum(text), ...(art === "tod" && { alter }),
      })),
    };
  };
  const personen = [person("anna", "Anna"), person("karl", "Karl"), person("eva", "Eva"), person("fremd", "Franz")];
  return {
    ...baum,
    personen: Object.fromEntries(personen.map((p) => [p.id, p])),
    familien: { f: { id: "f", rev: 1, geaendert: "", geaendertVon: "", partner1Id: "karl", partner2Id: "anna", kinderIds: ["eva"], ereignisse: [] } },
    ignorierteHinweise: [],
  };
}
const gruppen = (b: Stammbaum, id: string) => findeLuecken(b, stichtag).filter((f) => f.personId === id).map((f) => f.gruppe);

test("Reihenfolge: nur melden, was auch bei unscharfen Daten sicher falsch ist", () => {
  const b = familie({
    anna: { geburt: "1900", tod: "3.5.1890", begraebnis: "1.5.1890" },
    karl: { geburt: "um 1900", tod: "1898", begraebnis: "1898" },
  });
  expect(gruppen(b, "anna").filter((g) => g === "Reihenfolge der Daten")).toHaveLength(2);
  expect(gruppen(b, "karl")).not.toContain("Reihenfolge der Daten");
});

test("Alter der Eltern: jünger als 12, älter als 60 oder nach dem Kind geboren", () => {
  const mit = (anna: string) => gruppen(familie({ anna: { geburt: anna }, eva: { geburt: "1900" } }), "anna");
  expect(mit("1889")).toContain("Alter der Eltern");
  expect(mit("1888")).toEqual([]);
  expect(mit("1840")).toEqual([]);
  expect(mit("1839")).toContain("Alter der Eltern");
  expect(mit("1905")).toContain("Alter der Eltern");
});

test("Altersangabe, unlesbare und künftige Daten, fehlende Angaben", () => {
  const b = familie({
    anna: { geburt: "1.1.1900", tod: "1.2.1980", alter: "70" },
    karl: { geburt: "31.2.1900" },
    fremd: { geburt: "2050", tod: "unbekannt" },
  });
  expect(gruppen(b, "anna")).toEqual(["Widersprüchliches Alter"]);
  expect(gruppen(b, "karl")).toEqual(["Unklare Daten"]);
  expect(gruppen(b, "fremd")).toEqual(["Unklare Daten", "Ohne Verbindung zur Familie"]);
  expect(gruppen(b, "eva")).toEqual(["Ohne Geburtsdatum"]);
});

test("Doppelt: gleicher Name mit passenden Daten, aber nicht Mutter und Tochter", () => {
  const paare = (d: Parameters<typeof familie>[0]) => findeLuecken(familie(d), stichtag).filter((f) => f.gruppe === "Vielleicht doppelt");
  expect(paare({ eva: { geburt: "4.5.1900" }, fremd: { name: "Eva", geburt: "1900" } })).toHaveLength(1);
  expect(paare({ eva: { geburt: "1900" }, fremd: { name: "Eva", geburt: "1930" } })).toHaveLength(0);
  expect(paare({ anna: { geburt: "1870" }, eva: { name: "Anna" } })).toHaveLength(0);
});

test("„Passt so“ gilt nur, solange die Angaben gleich bleiben", () => {
  const b = familie({ anna: { geburt: "1900", tod: "1890" } });
  const fund = findeLuecken(b, stichtag)[0]!;
  const danach = passtSo(b, fund.schluessel, "z");
  expect(danach.ignorierteHinweise).toEqual([fund.schluessel]);
  expect(dochZeigen(danach, fund.schluessel, "z").ignorierteHinweise).toEqual([]);
  expect(findeLuecken(familie({ anna: { geburt: "1900", tod: "1891" } }), stichtag)[0]!.schluessel).not.toBe(fund.schluessel);
});

test("Buch: Kapitel je Generation, niemand doppelt, Partner bei den Nachkommen dabei", () => {
  const start = baum.personen.p_peter!;
  const vor = buchkapitel(baum, start, "vorfahren");
  expect(vor.slice(0, 3).map((k) => k.titel)).toEqual(["", "Eltern", "Großeltern"]);
  expect(buchkapitel(baum, start, "vorfahren", 1)).toHaveLength(2);
  expect(buchkapitel(baum, start, "person")).toEqual([{ titel: "", personen: [start] }]);
  const nach = buchkapitel(baum, baum.personen.p_friedrich!, "nachkommen");
  expect(nach[0]!.personen.map((p) => p.id)).toContain("p_gertrude");
  for (const buch of [vor, nach]) {
    const ids = buch.flatMap((k) => k.personen.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
  }
});
