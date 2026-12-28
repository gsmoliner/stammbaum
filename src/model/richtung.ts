/** Wohin die Nachkommen wachsen. */
export type Richtung = "runter" | "hoch" | "rechts" | "links";
export const RICHTUNGEN: { wert: Richtung; name: string; aelteste: string }[] = [
  { wert: "runter", name: "Oben nach unten", aelteste: "oben" },
  { wert: "hoch", name: "Unten nach oben", aelteste: "unten" },
  { wert: "rechts", name: "Links nach rechts", aelteste: "links" },
  { wert: "links", name: "Rechts nach links", aelteste: "rechts" },
];

/** Generationen stehen nebeneinander statt übereinander. */
export const istLiegend = (r: Richtung) => r === "rechts" || r === "links";

/** Stelle im gedachten Bild: `quer` entlang einer Generation, `tief` von den Vorfahren zu den Nachkommen. */
export type Stelle = [quer: number, tief: number];

export function aufsBild(richtung: Richtung, [quer, tief]: Stelle): { x: number; y: number } {
  // `|| 0` vermeidet eine negative Null.
  const t = richtung === "hoch" || richtung === "links" ? -tief || 0 : tief;
  return istLiegend(richtung) ? { x: t, y: quer } : { x: quer, y: t };
}

/** Bogen von der vorigen Stelle nach `bis`; `ueber` zieht ihn zur Seite. */
export interface Bogen {
  ueber: Stelle;
  bis: Stelle;
}

export function linienzug(richtung: Richtung, stellen: (Stelle | Bogen)[]): string {
  const text = (s: Stelle) => {
    const { x, y } = aufsBild(richtung, s);
    return `${x},${y}`;
  };
  return stellen.map((s, i) => ("ueber" in s ? `Q${text(s.ueber)} ${text(s.bis)}` : `${i ? "L" : "M"}${text(s)}`)).join("");
}

/** Die Punkte eines Linienzugs, Bögen als gerade Strecke. */
export const punkteAus = (pfad: string): { x: number; y: number }[] =>
  pfad.replace(/Q\S+ /g, "L").slice(1).split("L").map((p) => {
    const [x, y] = p.split(",").map(Number);
    return { x: x!, y: y! };
  });

/** Radius der Ecken; kleiner als der Abstand der Querlinien von den Kästchen. */
const RADIUS = 18;

/**
 * Derselbe Linienzug mit runden Ecken, nur zum Zeichnen; gerechnet wird mit den eckigen. Auf kurzen Stücken wird der
 * Radius kleiner, Bögen über fremde Linien bleiben, wie sie sind.
 */
export function mitRundenEcken(pfad: string): string {
  const teile = [...pfad.matchAll(/([MLQ])([^MLQ]+)/g)].map(([, art, zahlen]) => {
    const werte = zahlen!.split(/[ ,]/).map(Number);
    return { art: art!, zahlen: zahlen!, x: werte.at(-2)!, y: werte.at(-1)! };
  });
  const stuecke = teile.filter((t, i) => t.art !== "L" || Math.hypot(t.x - teile[i - 1]!.x, t.y - teile[i - 1]!.y) > 0.01);
  return stuecke.map((t, i) => {
    const [vor, nach] = [stuecke[i - 1], stuecke[i + 1]];
    if (t.art !== "L" || nach?.art !== "L") return t.art + t.zahlen;
    const [hin, weg] = [vor!, nach].map((n) => ({ x: n.x - t.x, y: n.y - t.y, laenge: Math.hypot(n.x - t.x, n.y - t.y) })) as [Arm, Arm];
    // Geradeaus gibt es keine Ecke.
    if (Math.abs(hin.x * weg.y - hin.y * weg.x) < 0.01) return `L${t.x},${t.y}`;
    const r = Math.min(RADIUS, hin.laenge / 2, weg.laenge / 2);
    const auf = (a: Arm) => `${t.x + (a.x / a.laenge) * r},${t.y + (a.y / a.laenge) * r}`;
    return `L${auf(hin)}Q${t.x},${t.y} ${auf(weg)}`;
  }).join("");
}

interface Arm {
  x: number;
  y: number;
  laenge: number;
}

/** `pfade`: Linien, die außen an den Kästchen vorbeiführen und sonst abgeschnitten wären. */
export function rahmenUm(kaesten: { x: number; y: number }[], { breite, hoehe }: { breite: number; hoehe: number }, pfade: string[] = []) {
  // Schleife statt Math.min(...): sicher auch bei sehr vielen Kästchen.
  const r = { links: Infinity, rechts: -Infinity, oben: Infinity, unten: -Infinity };
  for (const { x, y } of kaesten) {
    r.links = Math.min(r.links, x - breite / 2);
    r.rechts = Math.max(r.rechts, x + breite / 2);
    r.oben = Math.min(r.oben, y - hoehe / 2);
    r.unten = Math.max(r.unten, y + hoehe / 2);
  }
  // 20: so weit ragt das Zeichen des Paares über seine Linie hinaus.
  for (const { x, y } of pfade.flatMap(punkteAus)) {
    r.links = Math.min(r.links, x - 20);
    r.rechts = Math.max(r.rechts, x + 20);
    r.oben = Math.min(r.oben, y - 20);
    r.unten = Math.max(r.unten, y + 20);
  }
  return kaesten.length ? { x: r.links, y: r.oben, breite: r.rechts - r.links, hoehe: r.unten - r.oben } : { x: 0, y: 0, breite, hoehe };
}
