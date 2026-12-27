import { expect, test } from "vitest";
import { nachkommenIds, vorfahrenIds } from "@/model/abfragen";
import { berechneLeiter, partnerVon, SCHILD } from "@/model/ahnenbilder";
import { berechneDoppelfaecher } from "@/model/doppelfaecher";
import { baum } from "./muster";

const p = (id: string) => baum.personen[id]!;

test("Leiter: er links, sie rechts, die Vorfahren nach außen, nichts übereinander", () => {
  const [mann, frau] = [p("p_friedrich"), p("p_gertrude")];
  expect(partnerVon(baum, mann)).toContain(frau);
  for (const [a, b] of [[mann, frau], [frau, mann]] as const) {
    const { schilder, rahmen } = berechneLeiter(baum, a, b, 6);
    const x = (id: string) => schilder.find((s) => s.person.id === id)!.x;
    expect(x(mann.id)).toBeLessThan(0);
    expect(x(frau.id)).toBeGreaterThan(0);
    for (const id of vorfahrenIds(baum, mann.id)) expect(x(id)).toBeLessThan(x(mann.id));
    for (const s of schilder) for (const t of schilder) {
      if (s !== t) expect(Math.abs(s.x - t.x) >= SCHILD.breite || Math.abs(s.y - t.y) >= SCHILD.hoehe).toBe(true);
      expect(s.y - SCHILD.hoehe / 2).toBeGreaterThanOrEqual(rahmen.y);
    }
  }
});

test("Leiter ohne Partner: Vaters Seite links, Mutters Seite rechts", () => {
  const { schilder, linien } = berechneLeiter(baum, p("p_peter"), undefined, 3);
  const x = (id: string) => schilder.find((s) => s.person.id === id)!.x;
  expect([x("p_friedrich"), x("p_peter"), x("p_gertrude")].map(Math.sign)).toEqual([-1, 0, 1]);
  expect(linien.join()).not.toContain("NaN");
});

test("Doppelfächer: Vorfahren oben, Nachkommen unten, vollständig und ohne Überschneidung", () => {
  const { oben, unten, radius } = berechneDoppelfaecher(baum, p("p_karl"), 6);
  const ids = (felder: typeof oben) => new Set(felder.flatMap((f) => f.person?.id ?? []));
  expect(ids(oben)).toEqual(new Set(vorfahrenIds(baum, "p_karl")));
  expect(ids(unten)).toEqual(new Set(nachkommenIds(baum, "p_karl")));
  for (const f of oben) expect(Math.cos((f.von + f.bis) / 2)).toBeGreaterThan(-0.001);
  for (const f of unten) expect(Math.cos((f.von + f.bis) / 2)).toBeLessThan(0.001);
  for (const [felder, r] of [[oben, radius.oben], [unten, radius.unten]] as const) {
    for (const f of felder) {
      expect(f.aussen).toBeLessThanOrEqual(r + 0.001);
      // Zwei Zeilen Schrift brauchen auch im schmalsten Feld Platz.
      expect(f.innen * (f.bis - f.von)).toBeGreaterThan(33);
      for (const g of felder) if (f !== g && f.generation === g.generation) expect(f.bis <= g.von + 1e-9 || g.bis <= f.von + 1e-9).toBe(true);
    }
  }
  // Der Älteste steht links.
  const mitte = (id: string) => { const f = unten.find((x) => x.person?.id === id)!; return Math.sin((f.von + f.bis) / 2); };
  expect(mitte("p_karljun")).toBeLessThan(mitte("p_friedrich"));
  expect(berechneDoppelfaecher({ ...baum, familien: {} }, p("p_karl"), 6)).toMatchObject({ unten: [], radius: { unten: 98 } });
});

test("Leiter hochkant: niemand fehlt, nichts überlappt, halb so breit, Eltern immer rechts", () => {
  for (const [person, partner] of [[p("p_peter"), undefined], [p("p_friedrich"), partnerVon(baum, p("p_friedrich"))[0]]] as const) {
    const quer = berechneLeiter(baum, person, partner, 4);
    const hoch = berechneLeiter(baum, person, partner, 4, true);
    expect(hoch.schilder.map((s) => s.person.id).sort()).toEqual(quer.schilder.map((s) => s.person.id).sort());
    expect(hoch.linien).toHaveLength(quer.linien.length);
    expect(hoch.rahmen.breite).toBeLessThan(quer.rahmen.breite);
    expect(hoch.rahmen.x).toBe(-SCHILD.breite / 2);
    for (const [i, a] of hoch.schilder.entries()) {
      for (const b of hoch.schilder.slice(i + 1)) expect(Math.abs(a.x - b.x) >= SCHILD.breite || Math.abs(a.y - b.y) >= SCHILD.hoehe).toBe(true);
    }
  }
});
