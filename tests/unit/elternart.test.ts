import { describe, expect, test } from "vitest";
import { exportiereGedcom } from "@/gedcom/export";
import { importiereGedcom } from "@/gedcom/import";
import { alleElternVon, geschwisterVon, partnerIds } from "@/model/abfragen";
import { auszug } from "@/model/auszug";
import { elternwort, linientext, mitUnklarem, ohneElternangaben, titelWeitereEltern } from "@/model/elternart";
import { aendereFamilie, ergaenzeWeitereEltern, loeschePerson, setzeElternart, setzeWeitereEltern, tauscheEltern } from "@/model/bearbeiten";
import { findeLuecken } from "@/model/luecken";
import { stelleWiederHer } from "@/model/papierkorb";
import type { Elternart, Geschlecht, Person, Stammbaum } from "@/model/typen";
import { erklaerung, verwandtschaft } from "@/model/verwandtschaft";
import { fuehreZusammen } from "@/model/zusammenfuehren";
import { schneideZu } from "@/model/zweig";
import { baum as muster, verknuepfungsfehler } from "./muster";

const wer = { von: "test", zeit: "2026-01-01T00:00:00Z" };
const spaeter = { von: "test", zeit: "2026-01-02T00:00:00Z" };

/** „Kind: Vater + Mutter | Vater + Mutter“, die zweiten sind die weiteren Eltern; „a“ am Ende heißt Frau. */
function familie(zeilen: Record<string, string>, arten: Record<string, Record<string, Elternart>> = {}, lebende: string[] = []): Stammbaum {
  const personen: Record<string, Person> = {};
  const familien: Stammbaum["familien"] = {};
  const hole = (id: string) =>
    (personen[id] ??= {
      id, rev: 1, geaendert: "", geaendertVon: "", vorname: id, nachname: "Muster", geschlecht: (id.endsWith("a") ? "w" : "m") as Geschlecht,
      medienIds: [], familienIds: [], ereignisse: lebende.includes(id) ? [] : [{ id: `t${id}`, art: "tod" }],
    });
  const paar = (eltern: string) => {
    const [v, m] = eltern.split(" + ").map(hole);
    const id = m ? eltern : `${eltern} allein`;
    const f = (familien[id] ??= { id, rev: 1, geaendert: "", geaendertVon: "", partner1Id: v!.id, ...(m && { partner2Id: m.id }), kinderIds: [], ereignisse: [{ id: `h${id}`, art: "heirat" }] });
    for (const p of [v!, m]) if (p && !p.familienIds.includes(id)) p.familienIds.push(id);
    return f;
  };
  for (const [kind, eltern] of Object.entries(zeilen)) {
    const [erste, zweite] = eltern.split(" | ");
    const f = paar(erste!);
    f.kinderIds.push(hole(kind).id);
    hole(kind).elternFamilieId = f.id;
    if (zweite) hole(kind).weitereElternFamilieId = paar(zweite).id;
    if (arten[kind]) hole(kind).elternArt = arten[kind];
  }
  return { ...muster, personen, familien, papierkorb: [] };
}

const adoptiert = (lebende: string[] = []) =>
  familie(
    { Kai: "Adi + Ada | Leo + Lea", Eva: "Adi + Ada", Tom: "Leo + Lea", Adi: "Opa1 + Oma1a", Leo: "Opa2 + Oma2a" },
    { Kai: { Adi: "adoptiv", Ada: "adoptiv" } },
    lebende,
  );
const name = (b: Stammbaum, x: string, y: string) => verwandtschaft(b, b.personen[x]!, b.personen[y]!)?.name;
const p = (b: Stammbaum, id: string) => b.personen[id]!;

describe("Bezeichnungen", () => {
  const b = adoptiert();
  test("auf der Personenseite und an der Linie", () => {
    expect([elternwort(p(b, "Kai"), p(b, "Adi")), elternwort(p(b, "Kai"), p(b, "Lea"))]).toEqual(["Adoptivvater", "Mutter"]);
    expect(titelWeitereEltern(b, p(b, "Kai"))).toBe("Leibliche Eltern");
    expect(linientext(p(b, "Kai"), [p(b, "Adi"), p(b, "Ada")])).toBe("adoptiert");
    expect(linientext(p(b, "Kai"), [p(b, "Leo"), p(b, "Lea")])).toBeUndefined();
    const stief = familie({ Kai: "Sepp + Lea" }, { Kai: { Sepp: "stief" } });
    expect(linientext(p(stief, "Kai"), [p(stief, "Sepp"), p(stief, "Lea")])).toBe("Stiefvater");
    const offen = familie({ Kai: "Sepp + Lea" }, { Kai: { Sepp: "unbekannt" } });
    expect(mitUnklarem(elternwort(p(offen, "Kai"), p(offen, "Sepp")), p(offen, "Kai"), p(offen, "Sepp"))).toBe("Vater (ob leiblich, ist nicht bekannt)");
  });

  test("Geschwister: leiblich, adoptiv, halb", () => {
    expect(geschwisterVon(b, p(b, "Kai")).map((g) => [g.person.id, g.halb, g.art])).toEqual([["Eva", false, "adoptiv"], ["Tom", false, undefined]]);
    // Zwei Kinder derselben Mutter mit demselben Stiefvater sind deswegen keine Halbgeschwister.
    const stief = familie({ Kai: "Sepp + Lea", Eva: "Sepp + Lea", Neu: "Sepp + Lea" }, { Kai: { Sepp: "stief" }, Eva: { Sepp: "stief" } });
    expect(geschwisterVon(stief, p(stief, "Kai")).map((g) => [g.person.id, g.halb, g.art])).toEqual([["Eva", false, undefined], ["Neu", true, undefined]]);
  });

  test("„Wie verwandt?“ nennt leibliche und Adoptivfamilie", () => {
    expect(["Adi", "Ada", "Leo", "Lea", "Eva", "Tom", "Opa1", "Opa2"].map((x) => name(b, "Kai", x))).toEqual([
      "Adoptivvater", "Adoptivmutter", "Vater", "Mutter", "Adoptivschwester", "Bruder", "Adoptivgroßvater", "Großvater",
    ]);
    expect([name(b, "Adi", "Kai"), name(b, "Leo", "Kai"), name(b, "Eva", "Kai")]).toEqual(["Adoptivsohn", "Sohn", "Adoptivbruder"]);
    expect(verwandtschaft(b, p(b, "Kai"), p(b, "Opa1"))!.weg.map((s) => s.wie)).toEqual([undefined, "Adoptivvater", "Vater"]);
  });

  test("Vom Onkel adoptiert: der nähere Weg zuerst, der leibliche dazu", () => {
    const c = familie({ Kai: "Adi + Ada | Leo + Lea", Adi: "Opa1 + Oma1a", Leo: "Opa1 + Oma1a" }, { Kai: { Adi: "adoptiv", Ada: "adoptiv" } });
    const v = verwandtschaft(c, p(c, "Kai"), p(c, "Adi"))!;
    expect([v.name, v.weitere!.map((w) => w.name)]).toEqual(["Adoptivvater", ["Onkel"]]);
    // Gleich weit weg: leiblich geht vor.
    expect(name(c, "Kai", "Opa1")).toBe("Großvater");
  });

  test("Stiefvater ohne eigenen Eintrag bleibt, seine frühere Frau ist keine Stiefmutter", () => {
    const c = familie({ Kai: "Leo + Lea | Sepp + Lea", Max: "Sepp + Fria" }, { Kai: { Sepp: "stief" } });
    expect([name(c, "Kai", "Sepp"), name(c, "Kai", "Fria"), name(c, "Kai", "Max")]).toEqual(["Stiefvater", undefined, "Stiefbruder"]);
    expect(erklaerung(verwandtschaft(c, p(c, "Kai"), p(c, "Max"))!)).toContain("denselben Vater");
  });
});

describe("Bearbeiten", () => {
  test("Art setzen und auf leiblich zurück", () => {
    let b = familie({ Kai: "Sepp + Lea" });
    b = setzeElternart(b, "Kai", { Sepp: "stief" }, wer);
    expect(p(b, "Kai").elternArt).toEqual({ Sepp: "stief" });
    b = setzeElternart(b, "Kai", { Sepp: undefined }, wer);
    expect(p(b, "Kai").elternArt).toBeUndefined();
  });

  test("Zweites Paar eintragen, tauschen, erstes Paar löschen", () => {
    let b = familie({ Kai: "Adi + Ada", Tom: "Leo + Lea" });
    b = setzeWeitereEltern(b, "Kai", "Leo + Lea", {}, wer);
    b = setzeElternart(b, "Kai", { Adi: "adoptiv", Ada: "adoptiv" }, wer);
    expect(alleElternVon(b, p(b, "Kai")).map((e) => e.id)).toEqual(["Adi", "Ada", "Leo", "Lea"]);
    expect(verknuepfungsfehler(b)).toEqual([]);
    const getauscht = tauscheEltern(b, "Kai", wer);
    expect([p(getauscht, "Kai").elternFamilieId, p(getauscht, "Kai").weitereElternFamilieId]).toEqual(["Leo + Lea", "Adi + Ada"]);
    expect(getauscht.familien["Leo + Lea"]!.kinderIds).toContain("Kai");
    expect(getauscht.familien["Adi + Ada"]!.kinderIds).toEqual([]);
    expect(verknuepfungsfehler(getauscht)).toEqual([]);
    // Sind beide Adoptiveltern weg, stehen die leiblichen im Baum.
    const ohne = loeschePerson(loeschePerson(b, "Adi", wer), "Ada", spaeter);
    expect([p(ohne, "Kai").elternFamilieId, p(ohne, "Kai").weitereElternFamilieId, p(ohne, "Kai").elternArt]).toEqual(["Leo + Lea", undefined, undefined]);
    expect(verknuepfungsfehler(ohne)).toEqual([]);
  });

  test("Vater ergänzt, der noch nicht im Stammbaum bei einer Familie ist", () => {
    let b = familie({ Kai: "Leo + Lea" });
    b = ergaenzeWeitereEltern(b, "Kai", { ...p(b, "Leo"), id: "Sepp", vorname: "Sepp", familienIds: [] }, "vater", "stief", wer);
    expect(alleElternVon(b, p(b, "Kai")).map((e) => e.id)).toEqual(["Leo", "Lea", "Sepp"]);
    expect(p(b, "Kai").elternArt).toEqual({ Sepp: "stief" });
  });

  test("Leibliche Mutter neben der Stiefmutter: mit dem Vater in den Baum, allein nicht, Adoptiveltern bleiben", () => {
    const mutter = (b: Stammbaum) => ({ ...p(b, "Leo"), id: "Ria", vorname: "Ria", geschlecht: "w" as const, familienIds: [] });
    const paare = (b: Stammbaum) => [p(b, "Kai").elternFamilieId, p(b, "Kai").weitereElternFamilieId].map((f) => (f ? partnerIds(b.familien[f]!) : []));
    const anfang = familie({ Kai: "Leo + Sabine", Eva: "Leo + Sabine" });
    const stief = setzeElternart(anfang, "Kai", { Sabine: "stief" }, wer);
    const dazu = ergaenzeWeitereEltern(stief, "Kai", mutter(stief), "mutter", undefined, wer, "Leo");
    expect(paare(dazu)).toEqual([["Leo", "Ria"], ["Leo", "Sabine"]]);
    expect(p(dazu, "Eva").elternFamilieId).toBe("Leo + Sabine");
    expect(verknuepfungsfehler(dazu)).toEqual([]);

    // Ohne Vater rutschte Leo sonst aus dem Baum; nachgetragen passt es.
    const allein = ergaenzeWeitereEltern(stief, "Kai", mutter(stief), "mutter", undefined, wer);
    expect(paare(allein)).toEqual([["Leo", "Sabine"], ["Ria"]]);
    const nach = ergaenzeWeitereEltern(allein, "Kai", p(allein, "Leo"), "vater", undefined, wer);
    expect(paare(nach)).toEqual([["Leo", "Ria"], ["Leo", "Sabine"]]);
    expect(p(nach, "Kai").elternArt).toEqual({ Sabine: "stief" });
    expect(verknuepfungsfehler(nach)).toEqual([]);

    const adoptiv = setzeElternart(anfang, "Kai", { Leo: "adoptiv", Sabine: "adoptiv" }, wer);
    expect(paare(ergaenzeWeitereEltern(adoptiv, "Kai", mutter(adoptiv), "mutter", undefined, wer))).toEqual([["Leo", "Sabine"], ["Ria"]]);
    const pflege = setzeElternart(anfang, "Kai", { Leo: "pflege", Sabine: "pflege" }, wer);
    expect(paare(ergaenzeWeitereEltern(pflege, "Kai", mutter(pflege), "mutter", undefined, wer))).toEqual([["Ria"], ["Leo", "Sabine"]]);
  });

  test("Sind die beiden schon ein Paar, entsteht kein doppeltes", () => {
    const b = setzeElternart(familie({ Kai: "Leo + Sabine", Tom: "Leo + Lea" }), "Kai", { Sabine: "stief" }, wer);
    const neu = ergaenzeWeitereEltern(b, "Kai", p(b, "Lea"), "mutter", undefined, wer, "Leo");
    expect(p(neu, "Kai").elternFamilieId).toBe("Leo + Lea");
    expect(Object.keys(neu.familien)).toHaveLength(2);
    expect(verknuepfungsfehler(neu)).toEqual([]);
  });

  test("Aus dem Papierkorb kommt die Angabe zurück", () => {
    const b = adoptiert();
    const gleich = (x: Stammbaum) => [p(x, "Kai").elternFamilieId, p(x, "Kai").weitereElternFamilieId, p(x, "Kai").elternArt];
    for (const id of ["Kai", "Adi", "Leo"]) {
      const weg = loeschePerson(b, id, wer);
      const zurueck = stelleWiederHer(weg, weg.papierkorb[0]!, spaeter);
      expect(gleich(zurueck)).toEqual(gleich(b));
      expect(verknuepfungsfehler(zurueck)).toEqual([]);
    }
    const f = b.familien["Adi + Ada"]!;
    const geloest = aendereFamilie(b, f.id, { ereignisse: f.ereignisse, kinderIds: ["Eva"], entfernt: ["Kai"] }, wer);
    expect(p(geloest, "Kai").elternFamilieId).toBe("Leo + Lea");
    expect(verknuepfungsfehler(geloest)).toEqual([]);
  });
});

test("Zusammenführen: zwei ändern je ein Elternteil", () => {
  const b = familie({ Kai: "Sepp + Lea" });
  const hier = setzeElternart(b, "Kai", { Sepp: "stief" }, wer);
  const dort = setzeElternart(b, "Kai", { Lea: "pflege" }, spaeter);
  const { baum } = fuehreZusammen(b, hier, dort, spaeter);
  expect(p(baum, "Kai").elternArt).toEqual({ Sepp: "stief", Lea: "pflege" });
});

describe("GED-Datei", () => {
  const rundlauf = (b: Stammbaum) => {
    const datei = exportiereGedcom(b, "0");
    const { baum, hinweise } = importiereGedcom(datei, wer);
    return { datei, hinweise, baum, nenne: (id: string) => Object.values(baum.personen).find((x) => x.vorname === id)! };
  };

  test("beide Elternpaare und jede Art kommen unverändert zurück", () => {
    const b = familie(
      { Kai: "Adi + Ada | Leo + Lea", Eva: "Leo + Lea | Sepp + Lea", Max: "Sepp + Fria", Tom: "Leo | Sepp + Fria" },
      { Kai: { Adi: "adoptiv", Ada: "adoptiv" }, Eva: { Sepp: "stief" }, Max: { Sepp: "unbekannt", Fria: "pflege" }, Tom: { Sepp: "pflege", Fria: "pflege" } },
    );
    const { datei, baum, hinweise, nenne } = rundlauf(b);
    for (const id of ["Kai", "Eva", "Max", "Tom"]) {
      const neu = nenne(id);
      expect(alleElternVon(baum, neu).map((e) => e.vorname)).toEqual(alleElternVon(b, p(b, id)).map((e) => e.vorname));
      expect(Object.fromEntries(Object.entries(neu.elternArt ?? {}).map(([e, art]) => [baum.personen[e]!.vorname, art]))).toEqual(p(b, id).elternArt);
    }
    expect(hinweise).toEqual([]);
    expect(verknuepfungsfehler(baum)).toEqual([]);
    expect(exportiereGedcom({ ...baum, meta: b.meta }, "0")).toBe(datei);
  });

  const datei = (indi: string, fam: string) => ["0 HEAD", "1 CHAR UTF-8", "0 @I1@ INDI", "1 NAME Kai /Muster/", ...indi.split("|"), "0 @I2@ INDI", "1 NAME Adi /Muster/", "1 SEX M", "0 @I3@ INDI", "1 NAME Leo /Muster/", "1 SEX M", "0 @F1@ FAM", "1 HUSB @I2@", ...fam.split("|"), "0 @F2@ FAM", "1 HUSB @I3@", "1 CHIL @I1@", "0 TRLR"].join("\n");
  const lies = (indi: string, fam: string) => {
    const { baum, hinweise } = importiereGedcom(datei(indi, fam), wer);
    const kai = Object.values(baum.personen).find((x) => x.vorname === "Kai")!;
    return { eltern: alleElternVon(baum, kai).map((e) => [e.vorname, kai.elternArt?.[e.id]]), hinweise: hinweise.map((h) => h.text) };
  };

  test("Angaben anderer Programme; die Reihenfolge bei der Person entscheidet", () => {
    expect(lies("1 FAMC @F2@|1 FAMC @F1@|2 PEDI Adopted", "1 CHIL @I1@")).toEqual({ eltern: [["Leo", undefined], ["Adi", "adoptiv"]], hinweise: [] });
    expect(lies("1 FAMC @F1@|1 FAMC @F2@", "1 CHIL @I1@|2 _FREL Step")).toEqual({ eltern: [["Adi", "stief"], ["Leo", undefined]], hinweise: [] });
  });

  test("Unklares kommt auf die Prüfliste", () => {
    const ohne = lies("1 FAMC @F1@|1 FAMC @F2@", "1 CHIL @I1@");
    expect(ohne.eltern.map(([e]) => e)).toEqual(["Adi", "Leo"]);
    expect(ohne.hinweise).toEqual([expect.stringContaining("in zwei Familien als Kind")]);
    expect(lies("1 FAMC @F1@|2 PEDI sealing|1 FAMC @F2@", "1 CHIL @I1@").hinweise).toEqual([expect.stringContaining("sealing")]);
  });
});

describe("Familien-Link", () => {
  test("Bei Verstorbenen steht alles, bei Lebenden nichts davon", () => {
    const tot = auszug(adoptiert(), new Set());
    expect([p(tot, "Kai").weitereElternFamilieId, p(tot, "Kai").elternArt]).toEqual(["Leo + Lea", { Adi: "adoptiv", Ada: "adoptiv" }]);
    for (const lebt of ["Kai", "Adi", "Lea"]) {
      for (const lebende of ["name", "daten", "alles"] as const) {
        const b = auszug(adoptiert([lebt]), new Set(), undefined, { lebende });
        expect(JSON.stringify(b)).not.toMatch(/adoptiv|elternArt|weitereEltern/);
        expect(p(b, "Kai").elternFamilieId).toBe("Adi + Ada");
      }
    }
  });

  test("Ein Elternteil ohne weitere Familie bleibt nicht als halbes Paar stehen", () => {
    const b = familie({ Kai: "Adi + Ada | Leo" }, { Kai: { Adi: "adoptiv", Ada: "adoptiv" } }, ["Kai"]);
    const gast = auszug(b, new Set());
    expect([gast.familien["Leo allein"], p(gast, "Leo").familienIds]).toEqual([undefined, []]);
    expect(verknuepfungsfehler(gast)).toEqual([]);
  });

  test("Zweig ohne das zweite Paar behält keinen Verweis darauf", () => {
    const b = schneideZu(adoptiert(), { personId: "Adi" });
    expect(p(b, "Kai").weitereElternFamilieId).toBeUndefined();
    expect(b.personen.Leo).toBeUndefined();
    expect(verknuepfungsfehler(b)).toEqual([]);
  });
});

test("Ausgeschaltet steht nur das gewählte Paar, ohne jede Kennzeichnung", () => {
  const b = adoptiert();
  const aus = ohneElternangaben(b);
  expect(alleElternVon(aus, p(aus, "Kai")).map((e) => e.id)).toEqual(["Adi", "Ada"]);
  expect(p(aus, "Kai").elternArt).toBeUndefined();
  expect(ohneElternangaben(b)).toBe(aus);
  expect(ohneElternangaben(muster)).toBe(muster);
});

test("Das Alter von Adoptiv- und Stiefeltern ist keine Unstimmigkeit", () => {
  const geboren = (b: Stammbaum, id: string, j: number) => {
    b.personen[id]!.ereignisse.push({ id: `g${id}`, art: "geburt", datum: { text: String(j), art: "genau", von: { j } } });
  };
  for (const [art, anzahl] of [["stief", 0], [undefined, 1]] as const) {
    const b = familie({ Kai: "Sepp + Lea" }, art && { Kai: { Sepp: art } });
    geboren(b, "Kai", 1900);
    geboren(b, "Sepp", 1895);
    expect(findeLuecken(b).filter((f) => f.gruppe === "Alter der Eltern")).toHaveLength(anzahl);
  }
});
