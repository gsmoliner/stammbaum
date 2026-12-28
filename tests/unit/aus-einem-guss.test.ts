import { expect, test } from "vitest";
import { elternVon, familienVon, partnerIds } from "@/model/abfragen";
import { alsZweiterElternteil, kinderMitPlatz, legeZusammen, neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { doppeltePaare } from "@/model/doppeltepaare";
import { findeLuecken, passtSo } from "@/model/luecken";
import type { Ereignis, Familie, Stammbaum } from "@/model/typen";
import { baum, urheber, verknuepfungsfehler } from "./muster";

const person = (vorname: string, geschlecht: "m" | "w" | "u") => neuePerson({ vorname, nachname: "Probe", geschlecht }, urheber);
const ereignis = (art: "heirat" | "scheidung", datum?: string, ort?: string): Ereignis => ({ id: `${art}${datum}${ort}`, art, ...(datum && { datum: leseDatum(datum)! }), ...(ort && { ort }) });

/** Dasselbe Paar zweimal, jedes Mal mit einem Kind. */
function doppelt(eins: Partial<Familie>, zwei: Partial<Familie>) {
  const [vater, mutter, a, z] = [person("Vater", "m"), person("Mutter", "w"), person("Anton", "m"), person("Zita", "w")];
  let b: Stammbaum = speicherePerson(speicherePerson(baum, vater, urheber), mutter, urheber);
  b = verknuepfe(b, vater.id, mutter, "partner", urheber);
  b = verknuepfe(b, vater.id, mutter, "partner", urheber);
  const [f1, f2] = familienVon(b, b.personen[vater.id]!).map((f) => f.id) as [string, string];
  b = verknuepfe(b, vater.id, a, "kind", urheber, f1);
  b = verknuepfe(b, vater.id, z, "kind", urheber, f2);
  b = { ...b, familien: { ...b.familien, [f1]: { ...b.familien[f1]!, ...eins }, [f2]: { ...b.familien[f2]!, ...zwei } } };
  return { b, vater, mutter, a, z };
}
const paarfunde = (b: Stammbaum) => findeLuecken(b).filter((f) => f.gruppe === "Paar doppelt eingetragen");

test("Ein doppeltes Paar wird gemeldet; zusammengelegt bleiben Kinder, Hochzeit und Notizen", () => {
  expect(doppeltePaare(baum)).toEqual([]);
  const { b, vater, mutter, a, z } = doppelt({ ereignisse: [ereignis("heirat", "1950")], notiz: "Eins" }, { ereignisse: [ereignis("heirat", undefined, "Musterdorf")], notiz: "Zwei" });
  const [fund, ...rest] = paarfunde(b);
  expect(rest).toEqual([]);
  expect([fund!.personId, fund!.andereId].sort()).toEqual([vater.id, mutter.id].sort());

  const neu = legeZusammen(b, ...fund!.zusammenlegen!, urheber);
  const [familie, ...weitere] = familienVon(neu, neu.personen[vater.id]!);
  expect(weitere).toEqual([]);
  expect([...familie!.kinderIds].sort()).toEqual([a.id, z.id].sort());
  expect(familie!.ereignisse).toHaveLength(1);
  expect(familie!.ereignisse[0]).toMatchObject({ art: "heirat", datum: { text: "1950" }, ort: "Musterdorf" });
  expect(familie!.notiz).toMatch(/Eins/);
  expect(familie!.notiz).toMatch(/Zwei/);
  expect(paarfunde(neu)).toEqual([]);
  expect(verknuepfungsfehler(neu)).toEqual([]);
});

test("Verschiedene Hochzeiten oder eine zweite Ehe legt die App nicht zusammen; „Passt so“ gilt dafür", () => {
  const verschieden: [Partial<Familie>, Partial<Familie>][] = [
    [{ ereignisse: [ereignis("heirat", "1950")] }, { ereignisse: [ereignis("heirat", "1970")] }],
    [{ ereignisse: [ereignis("heirat", "1950"), ereignis("scheidung", "1960")] }, { ereignisse: [ereignis("heirat")] }],
    [{ ereignisse: [ereignis("heirat", "1950")] }, { unverheiratet: true }],
  ];
  for (const [eins, zwei] of verschieden) {
    const { b } = doppelt(eins, zwei);
    const [fund] = paarfunde(b);
    expect(fund!.zusammenlegen).toBeUndefined();
    expect(passtSo(b, fund!.schluessel, "z").ignorierteHinweise).toContain(paarfunde(b)[0]!.schluessel);
  }
  // Ohne Näheres in einer der beiden gibt es keinen Widerspruch.
  const { b, vater } = doppelt({}, { unverheiratet: true });
  const neu = legeZusammen(b, ...paarfunde(b)[0]!.zusammenlegen!, urheber);
  expect(familienVon(neu, neu.personen[vater.id]!)[0]!.unverheiratet).toBe(true);
});

test("Ein Name durch Heirat ohne Partner steht unter „Lücken und Fehler“, mit Partner nicht mehr", () => {
  const eva = { ...person("Eva", "w"), namen: [{ id: "n1", name: "Beispiel", anlass: "heirat" as const }, { id: "n2", name: "Evi", anlass: "schreibweise" as const }] };
  const b = speicherePerson(baum, eva, urheber);
  const funde = (x: Stammbaum) => findeLuecken(x).filter((f) => f.gruppe === "Neuer Name ohne Partner" && f.personId === eva.id);
  expect(funde(b)).toHaveLength(1);
  expect(funde(b)[0]!.text).toContain("Beispiel");
  expect(funde(verknuepfe(b, eva.id, person("Paul", "m"), "partner", urheber))).toEqual([]);
});

test("Ein Kind mit nur einem Elternteil lässt sich beim anderen wählen", () => {
  const [mutter, vater, frau, offen, kind, schwester] = [person("Mutter", "w"), person("Vater", "m"), person("Frau", "w"), person("Offen", "u"), person("Kind", "w"), person("Schwester", "w")];
  let b = [mutter, vater, frau, offen].reduce((s, p) => speicherePerson(s, p, urheber), baum);
  b = verknuepfe(b, mutter.id, kind, "kind", urheber);
  b = verknuepfe(b, mutter.id, schwester, "kind", urheber);
  const waehlbar = (id: string) => kinderMitPlatz(b, b.personen[id]!).map((k) => k.id);
  expect(waehlbar(vater.id)).toEqual(expect.arrayContaining([kind.id, schwester.id]));
  expect(waehlbar(offen.id)).toContain(kind.id);
  // Weder die eigenen Kinder noch neben jemandem in derselben Rolle, und niemand, der schon beide hat.
  expect(waehlbar(mutter.id)).not.toContain(kind.id);
  expect(waehlbar(frau.id)).not.toContain(kind.id);
  expect(waehlbar(vater.id)).not.toContain("p_peter");
  expect(waehlbar(kind.id)).not.toContain(schwester.id);

  const { rolle, neben } = alsZweiterElternteil(b, b.personen[kind.id]!, b.personen[vater.id]!)!;
  expect([rolle, neben.id]).toEqual(["vater", mutter.id]);
  const neu = verknuepfe(b, kind.id, b.personen[vater.id]!, rolle, urheber);
  for (const k of [kind, schwester]) expect(elternVon(neu, neu.personen[k.id]!).map((e) => e.id)).toEqual([vater.id, mutter.id]);
  expect(partnerIds(familienVon(neu, neu.personen[vater.id]!)[0]!)).toEqual([vater.id, mutter.id]);
  expect(verknuepfungsfehler(neu)).toEqual([]);
});
