import { describe, expect, test } from "vitest";
import { elternVon, geschwisterVon } from "@/model/abfragen";
import { EIGENE_FAMILIE, neuePerson, speicherePerson, verknuepfe, verknuepfeGeschwister, verknuepfeKindMit } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import { findeLuecken } from "@/model/luecken";
import { LEERE_PERSON, uebernimmNochJemand, vorschlagNochJemand } from "@/model/nochjemand";
import type { Geschlecht, Stammbaum } from "@/model/typen";
import { alleinMitKindern, andereElternDazu, fehlendeElternteile, geschwisterBezug, grundWarumNicht, kannDazu, moeglicheGeschwister, naheliegendeEltern, verknuepfePartner } from "@/model/zusammengehoerig";
import { baum, verknuepfungsfehler } from "./muster";

const wer = { von: "test", zeit: "2026-01-01T00:00:00Z" };
const neu = (vorname: string, geschlecht: Geschlecht = "u") => neuePerson({ vorname, nachname: "Probe", geschlecht }, wer);
const eltern = (b: Stammbaum, id: string) => elternVon(b, b.personen[id]!).map((p) => p.id).sort();
const [vater, mutter, a, b] = [neu("Vater", "m"), neu("Mutter", "w"), neu("Anna", "w"), neu("Bert", "m")];
const allein = speicherePerson(baum, vater, wer);
/** Zwei Kinder, zuerst ohne den anderen Elternteil eingetragen: einmal gemeinsam, einmal jedes für sich. */
const zusammen = verknuepfe(verknuepfe(allein, vater.id, a, "kind", wer), vater.id, b, "kind", wer);
const getrennt = verknuepfe(verknuepfe(allein, vater.id, a, "kind", wer, EIGENE_FAMILIE), vater.id, b, "kind", wer, EIGENE_FAMILIE);

describe("Kinder zuerst, Partner danach", () => {
  test("gefragt wird je Familie, nur bei Kindern ohne zweiten Elternteil", () => {
    expect(alleinMitKindern(zusammen, zusammen.personen[vater.id]!).map((x) => x.kinder.map((k) => k.id))).toEqual([[a.id, b.id]]);
    expect(alleinMitKindern(getrennt, getrennt.personen[vater.id]!)).toHaveLength(2);
    expect(alleinMitKindern(baum, baum.personen.p_walter!)).toEqual([]);
  });

  test.each([["gemeinsame Familie", zusammen], ["eigene Familien", getrennt]])("Ja bei allen, %s: eine Partnerschaft mit beiden Kindern", (_, s) => {
    const familien = alleinMitKindern(s, s.personen[vater.id]!).map((x) => x.familie.id);
    const neuer = verknuepfePartner(s, vater.id, mutter, familien, wer);
    expect(eltern(neuer, a.id)).toEqual([vater.id, mutter.id].sort());
    expect(eltern(neuer, b.id)).toEqual([vater.id, mutter.id].sort());
    expect(neuer.personen[mutter.id]!.familienIds).toHaveLength(1);
    expect(verknuepfungsfehler(neuer)).toEqual([]);
  });

  test("Ja nur bei einem: Das andere bleibt beim Vater allein", () => {
    const [erste] = alleinMitKindern(getrennt, getrennt.personen[vater.id]!);
    const s = verknuepfePartner(getrennt, vater.id, mutter, [erste!.familie.id], wer);
    expect(eltern(s, a.id)).toHaveLength(2);
    expect(eltern(s, b.id)).toEqual([vater.id]);
    expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("Nein oder keine Antwort: neue Partnerschaft, die Kinder bleiben, wie sie sind", () => {
    const s = verknuepfePartner(zusammen, vater.id, mutter, [], wer);
    expect(eltern(s, a.id)).toEqual([vater.id]);
    expect(s.personen[mutter.id]!.familienIds).toHaveLength(1);
    expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("das eigene Kind wird nicht zum Elternteil seiner Geschwister gemacht", () => {
    expect(kannDazu(zusammen, zusammen.personen[vater.id]!, zusammen.personen[a.id])).toEqual([]);
  });

  test("beim Durchsehen eines Vorschlags steht dieselbe Frage zur Wahl, vorgewählt ist sie nicht", () => {
    const person = zusammen.personen[vater.id]!;
    const n = { ...LEERE_PERSON, rolle: "partnerin" as const, vorname: "Mutter", nachname: "Neu" };
    const { ziele } = vorschlagNochJemand(zusammen, person, n);
    expect(ziele[0]).toEqual({ wert: "neu", name: "Neue Partnerschaft" });
    expect(ziele[1]!.name).toBe("Neue Partnerschaft, auch Mutter von Anna und Bert");
    const s = uebernimmNochJemand(zusammen, vater.id, n, ziele[1]!.wert, false, wer);
    expect(eltern(s, a.id)).toHaveLength(2);
    expect(verknuepfungsfehler(s)).toEqual([]);
  });
});

describe("Eltern", () => {
  const paar = verknuepfe(zusammen, vater.id, mutter, "partner", wer);
  test("beim Eintragen der Mutter steht die Partnerin des Vaters schon da", () => {
    expect(naheliegendeEltern(paar, paar.personen[a.id]!, "mutter").map((p) => p.id)).toEqual([mutter.id]);
    expect(naheliegendeEltern(zusammen, zusammen.personen[a.id]!, "mutter")).toEqual([]);
  });

  test("kommt der Vater als Erster dazu, fragt die App nach seiner Partnerin", () => {
    const kind = neu("Clara", "w");
    const s = speicherePerson(paar, kind, wer);
    expect(andereElternDazu(s, kind, s.personen[vater.id]!, "vater").map((p) => p.id)).toEqual([mutter.id]);
    const mit = verknuepfe(verknuepfe(s, kind.id, s.personen[vater.id]!, "vater", wer), kind.id, s.personen[mutter.id]!, "mutter", wer);
    expect(eltern(mit, kind.id)).toHaveLength(2);
    // Das Paar gab es schon; es entsteht kein zweites.
    expect(mit.personen[mutter.id]!.familienIds).toHaveLength(1);
    expect(verknuepfungsfehler(mit)).toEqual([]);
  });
});

describe("Geschwister", () => {
  test("mit Eltern als Kind der Eltern, ohne Eltern an der Person selbst", () => {
    const monika = baum.personen.p_monika!;
    expect(geschwisterBezug(baum, monika)).toMatchObject({ art: "kind", familieId: monika.elternFamilieId, geschwister: { id: "p_monika" } });
    expect(geschwisterBezug(allein, allein.personen[vater.id]!)).toEqual({ person: allein.personen[vater.id], art: "kind", geschwister: allein.personen[vater.id] });
  });

  test("ohne eingetragene Eltern stehen beide trotzdem als Geschwister da", () => {
    const s = verknuepfeGeschwister(allein, vater.id, a, wer);
    expect(geschwisterVon(s, s.personen[vater.id]!).map((g) => g.person.id)).toEqual([a.id]);
    expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("wählbar ist nur, wer noch keine Eltern hat", () => {
    const ids = moeglicheGeschwister(zusammen, zusammen.personen[vater.id]!).map((p) => p.id);
    expect(ids).not.toContain(a.id);
    expect(ids).not.toContain(vater.id);
    expect(ids.every((id) => !zusammen.personen[id]!.elternFamilieId)).toBe(true);
  });
});

describe("Zweiter Elternteil fehlt", () => {
  const paar = verknuepfe(zusammen, vater.id, mutter, "partner", wer);
  test("gemeldet wird es nur mit Partner, einmal für alle Geschwister", () => {
    expect(fehlendeElternteile(zusammen)).toHaveLength(fehlendeElternteile(baum).length);
    const [f] = fehlendeElternteile(paar).filter((x) => x.eingetragen.id === vater.id);
    expect(f!.kinder.map((k) => k.id)).toEqual([a.id, b.id]);
    expect(f!.moegliche.map((p) => p.id)).toEqual([mutter.id]);
  });

  test("mit einem Klick behoben ist die Meldung weg", () => {
    const fund = findeLuecken(paar).find((f) => f.elternteil?.kindId === a.id)!;
    expect(fund.text).toBe("Eingetragen ist bei Anna und Bert nur Vater Probe. Ist Mutter Probe die Mutter?");
    const s = verknuepfe(paar, a.id, paar.personen[mutter.id]!, "mutter", wer);
    expect(eltern(s, b.id)).toHaveLength(2);
    expect(findeLuecken(s).some((f) => f.elternteil?.kindId === a.id)).toBe(false);
    expect(verknuepfungsfehler(s)).toEqual([]);
  });

  test("wer beim Kind noch nicht geboren war, wird nicht vorgeschlagen", () => {
    const geboren = (p: typeof a, j: number) => ({ ...p, ereignisse: [{ id: `e_${p.id}`, art: "geburt" as const, datum: leseDatum(`${j}`) }] });
    const s = speicherePerson(speicherePerson(paar, geboren(paar.personen[a.id]!, 1950), wer), geboren(paar.personen[mutter.id]!, 1945), wer);
    expect(fehlendeElternteile(s as Stammbaum).some((x) => x.eingetragen.id === vater.id)).toBe(false);
  });
});

test("in der Suche steht der Grund, warum jemand nicht passt", () => {
  const s = verknuepfeKindMit(allein, vater.id, a, mutter, wer);
  const p = (id: string) => s.personen[id]!;
  expect(grundWarumNicht(s, p(vater.id), "partner", p(mutter.id))).toBe("Steht schon bei Vater");
  expect(grundWarumNicht(s, p(vater.id), "kind", p(mutter.id))).toBe("Ist mit Vater ein Paar");
  expect(grundWarumNicht(s, p(vater.id), "kind", p(a.id))).toBe("Steht schon bei den Kindern von Vater");
  expect(grundWarumNicht(s, p(vater.id), "kind", p("p_monika"))).toMatch(/^Hat schon Eltern: /);
  expect(grundWarumNicht(s, p(a.id), "vater", p(mutter.id))).toBe("Steht schon bei den Eltern von Anna");
  expect(grundWarumNicht(s, p(vater.id), "mutter", p(a.id))).toBe("Stammt selbst von Vater ab");
});
