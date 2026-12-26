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

export function rahmenUm(kaesten: { x: number; y: number }[], { breite, hoehe }: { breite: number; hoehe: number }) {
  // Schleife statt Math.min(...): sicher auch bei sehr vielen Kästchen.
  const r = { links: Infinity, rechts: -Infinity, oben: Infinity, unten: -Infinity };
  for (const { x, y } of kaesten) {
    r.links = Math.min(r.links, x - breite / 2);
    r.rechts = Math.max(r.rechts, x + breite / 2);
    r.oben = Math.min(r.oben, y - hoehe / 2);
    r.unten = Math.max(r.unten, y + hoehe / 2);
  }
  return kaesten.length ? { x: r.links, y: r.oben, breite: r.rechts - r.links, hoehe: r.unten - r.oben } : { x: 0, y: 0, breite, hoehe };
}
