import { hierarchy, tree } from "d3";
import { familienVon, kinderVon, partnerIn } from "@/model/abfragen";
import { vaterUndMutter } from "@/model/seiten";
import type { Person, Stammbaum } from "@/model/typen";

/** Ein Schild mit einem Namen; `x` und `y` sind seine Mitte. */
export interface Schild {
  schluessel: string;
  person: Person;
  x: number;
  y: number;
}

export interface Leiterbild {
  schilder: Schild[];
  /** Linienzüge von einer Person zu ihren Eltern. */
  linien: string[];
  rahmen: { x: number; y: number; breite: number; hoehe: number };
}

interface Knoten {
  person: Person;
  weg: string;
  aeste: Knoten[];
}

/** Vorfahren bis `tiefe` Generationen zurück, der Vater vor der Mutter; Unbekannte fehlen. */
function vorfahrenbaum(baum: Stammbaum, person: Person, tiefe: number, weg: string): Knoten {
  const { vater, mutter } = tiefe > 0 ? vaterUndMutter(baum, person) : {};
  return { person, weg, aeste: [vater, mutter].flatMap((p, i) => (p ? [vorfahrenbaum(baum, p, tiefe - 1, `${weg}${i}`)] : [])) };
}

function nachkommenbaum(baum: Stammbaum, person: Person, tiefe: number, weg: string): Knoten {
  const kinder = tiefe > 0 ? familienVon(baum, person).flatMap((f) => kinderVon(baum, f)) : [];
  return { person, weg, aeste: kinder.map((k, i) => nachkommenbaum(baum, k, tiefe - 1, `${weg}.${i}`)) };
}

export const SCHILD = { breite: 196, hoehe: 46 };
const SPALTE = SCHILD.breite + 44;
const ZEILE = SCHILD.hoehe + 12;

/** Mit wem jemand ein Paar in der Mitte der Leiter bilden kann. */
export const partnerVon = (baum: Stammbaum, person: Person): Person[] => [
  ...new Set(familienVon(baum, person).flatMap((f) => partnerIn(baum, f, person) ?? [])),
];

/**
 * Leiter: in der Mitte das Paar, links die Vorfahren von ihm, rechts die von ihr, je Generation eine Spalte. Ohne
 * Partner steht die Person allein, links die Seite des Vaters, rechts die der Mutter.
 */
export function berechneLeiter(baum: Stammbaum, person: Person, partner: Person | undefined, generationen: number): Leiterbild {
  const schilder: Schild[] = [];
  const linien: string[] = [];
  const setze = (k: Knoten, x: number, y: number) => schilder.push({ schluessel: k.weg, person: k.person, x, y });

  /** Verteilt einen Ast untereinander; liefert die Höhe seines ersten Schilds und die nächste freie Zeile. */
  const verteile = (k: Knoten, richtung: -1 | 1, x: number, frei: number): { y: number; frei: number } => {
    const eltern: number[] = [];
    for (const a of k.aeste) {
      const e = verteile(a, richtung, x + richtung * SPALTE, frei);
      eltern.push(e.y);
      frei = e.frei;
    }
    const y = eltern.length ? (eltern[0]! + eltern.at(-1)!) / 2 : frei;
    setze(k, x, y);
    verbinde(x, y, eltern, richtung);
    return { y, frei: eltern.length ? frei : frei + ZEILE };
  };
  const verbinde = (x: number, y: number, eltern: number[], richtung: -1 | 1) => {
    const [rand, knick, ziel] = [SCHILD.breite / 2, SPALTE / 2, SPALTE - SCHILD.breite / 2].map((d) => x + richtung * d);
    for (const e of eltern) linien.push(`M${rand},${y}H${knick}V${e}H${ziel}`);
  };
  /** Setzt eine Seite so, dass ihre Wurzel auf der Mittellinie liegt. */
  const seite = (wurzeln: Knoten[], richtung: -1 | 1, x: number) => {
    const [vorher, linieVorher] = [schilder.length, linien.length];
    let frei = 0;
    const hoehen = wurzeln.map((w) => {
      const e = verteile(w, richtung, x + richtung * SPALTE, frei);
      frei = e.frei;
      return e.y;
    });
    if (!hoehen.length) return;
    const mitte = (hoehen[0]! + hoehen.at(-1)!) / 2;
    verbinde(x, mitte, hoehen, richtung);
    for (const s of schilder.slice(vorher)) s.y -= mitte;
    for (let i = linieVorher; i < linien.length; i++) {
      linien[i] = linien[i]!.replace(/^M(\S+?),(\S+?)H(\S+?)V(\S+?)H/, (_, a: string, y: string, b: string, e: string) => `M${a},${Number(y) - mitte}H${b}V${Number(e) - mitte}H`);
    }
  };

  if (partner) {
    // Er links, sie rechts; sagt das Geschlecht nichts, bleibt die gewählte Person links.
    const tausche = person.geschlecht === "w" && partner.geschlecht !== "w" ? true : person.geschlecht !== "m" && partner.geschlecht === "m";
    const [links, rechts] = (tausche ? [partner, person] : [person, partner]).map((p, i) => vorfahrenbaum(baum, p, generationen, i ? "r" : "l"));
    const versatz = SCHILD.breite / 2 + 12;
    setze(links!, -versatz, 0);
    setze(rechts!, versatz, 0);
    linien.push(`M-12,0H12`);
    seite(links!.aeste, -1, -versatz);
    seite(rechts!.aeste, 1, versatz);
  } else {
    const k = vorfahrenbaum(baum, person, generationen, "m");
    setze(k, 0, 0);
    seite(k.aeste.filter((a) => a.weg === "m0"), -1, 0);
    seite(k.aeste.filter((a) => a.weg === "m1"), 1, 0);
  }
  const [xs, ys] = [schilder.map((s) => s.x), schilder.map((s) => s.y)];
  const [x, y] = [Math.min(...xs) - SCHILD.breite / 2, Math.min(...ys) - SCHILD.hoehe / 2];
  return { schilder, linien, rahmen: { x, y, breite: Math.max(...xs) + SCHILD.breite / 2 - x, hoehe: Math.max(...ys) + SCHILD.hoehe / 2 - y } };
}

/** Ein Strahl im Stern: Schild entlang der Richtung `winkel` (0 zeigt nach oben, im Uhrzeigersinn). */
export interface Strahl {
  schluessel: string;
  person: Person;
  winkel: number;
  radius: number;
  art: "mitte" | "vorfahr" | "nachkomme";
  /** Wo der Strahl beginnt: das äußere Ende des vorigen Schilds. */
  von?: { winkel: number; radius: number };
}

/** Schild im Stern; es liegt auf dem Strahl, daher zählt nach außen die Breite. */
export const STRAHL = { breite: 168, hoehe: 38, luecke: 40, mitte: 74 };

/** Stern: Vorfahren strahlen nach oben, Nachkommen nach unten. Fehlt eine Seite, nimmt die andere den ganzen Kreis. */
export function berechneStern(baum: Stammbaum, person: Person, generationen: number): { strahlen: Strahl[]; radius: number } {
  const strahlen: Strahl[] = [{ schluessel: "mitte", person, winkel: 0, radius: 0, art: "mitte" }];
  const seiten = [
    { art: "vorfahr" as const, wurzel: hierarchy(vorfahrenbaum(baum, person, generationen, "v"), (k) => k.aeste) },
    { art: "nachkomme" as const, wurzel: hierarchy(nachkommenbaum(baum, person, generationen, "n"), (k) => k.aeste) },
  ].filter((s) => s.wurzel.children);
  const blaetter = seiten.map((s) => s.wurzel.leaves().length);
  const alle = blaetter.reduce((a, b) => a + b, 0);
  let aussen = STRAHL.mitte;
  seiten.forEach(({ art, wurzel }, i) => {
    // Wer mehr Leute hat, bekommt mehr vom Kreis, aber jede Seite mindestens ein Drittel.
    const anteil = seiten.length === 1 ? 1 : Math.min(2 / 3, Math.max(1 / 3, blaetter[i]! / alle));
    const breite = anteil * 2 * Math.PI;
    const mitte = art === "vorfahr" || seiten.length === 1 ? 0 : Math.PI;
    const gesetzt = tree<Knoten>().size([1, 1]).separation((a, b) => (a.parent === b.parent ? 1 : 1.3))(wurzel);
    // Der Rand bleibt frei, damit sich die Seiten und beim ganzen Kreis Anfang und Ende nicht berühren.
    const rand = 0.5 / (blaetter[i]! + 1);
    const winkel = (x: number) => mitte + breite * (rand + x * (1 - 2 * rand) - 0.5);
    let radius = STRAHL.mitte;
    const radien = [0];
    for (let g = 1; g <= wurzel.height; g++) {
      const xs = gesetzt.descendants().filter((k) => k.depth === g).map((k) => winkel(k.x)).sort((a, b) => a - b);
      const eng = Math.min(...xs.slice(1).map((x, n) => x - xs[n]!), Math.PI / 2);
      // Innen, am engsten Punkt, müssen die Schilder nebeneinander Platz haben.
      const innen = Math.max(radius + (g === 1 ? 20 : STRAHL.luecke), (STRAHL.hoehe + 6) / (2 * Math.sin(eng / 2)));
      radien.push(innen + STRAHL.breite / 2);
      radius = innen + STRAHL.breite;
    }
    aussen = Math.max(aussen, radius);
    for (const k of gesetzt.descendants().slice(1)) {
      strahlen.push({
        schluessel: k.data.weg,
        person: k.data.person,
        winkel: winkel(k.x),
        radius: radien[k.depth]!,
        art,
        von: k.depth === 1 ? { winkel: winkel(k.x), radius: STRAHL.mitte } : { winkel: winkel(k.parent!.x), radius: radien[k.depth - 1]! + STRAHL.breite / 2 },
      });
    }
  });
  return { strahlen, radius: aussen };
}
