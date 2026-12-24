import { expect, test } from "vitest";
import { nachkommenIds, vorfahrenIds } from "@/model/abfragen";
import { berechneLeiter, berechneStern, partnerVon, SCHILD, STRAHL } from "@/model/ahnenbilder";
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

test("Stern: Vorfahren und Nachkommen vollständig, Schilder einer Generation berühren sich nicht", () => {
  const { strahlen, radius } = berechneStern(baum, p("p_friedrich"), 6);
  const ids = (art: string) => new Set(strahlen.filter((s) => s.art === art).map((s) => s.person.id));
  expect(ids("vorfahr")).toEqual(new Set(vorfahrenIds(baum, "p_friedrich")));
  expect(ids("nachkomme")).toEqual(new Set(nachkommenIds(baum, "p_friedrich")));
  for (const s of strahlen.slice(1)) {
    expect(s.radius + STRAHL.breite / 2).toBeLessThanOrEqual(radius + 0.001);
    for (const t of strahlen.slice(1)) {
      if (s === t || s.art !== t.art || s.radius !== t.radius) continue;
      const innen = s.radius - STRAHL.breite / 2;
      expect(2 * innen * Math.abs(Math.sin((s.winkel - t.winkel) / 2))).toBeGreaterThanOrEqual(STRAHL.hoehe);
    }
  }
  expect(berechneStern({ ...baum, familien: {} }, p("p_friedrich"), 6).strahlen).toHaveLength(1);
});
