import { familienVon, partnerIn } from "@/model/abfragen";
import { besonderesElternwort } from "@/model/elternart";
import { vaterUndMutter } from "@/model/seiten";
import type { Person, Stammbaum } from "@/model/typen";

/** Ein Schild mit einem Namen; `x` und `y` sind seine Mitte. */
export interface Schild {
  schluessel: string;
  person: Person;
  x: number;
  y: number;
  /** „Adoptivvater“, „Stiefmutter“ …, wenn nicht leiblich. */
  wort?: string;
}

export interface Leiterbild {
  schilder: Schild[];
  /** Linienzüge von einer Person zu ihren Eltern. */
  linien: string[];
  rahmen: { x: number; y: number; breite: number; hoehe: number };
  /** Die Person oder die Mitte zwischen den beiden. */
  mitte: { x: number; y: number };
}

interface Knoten {
  person: Person;
  weg: string;
  wort?: string;
  aeste: Knoten[];
}

/** Vorfahren bis `tiefe` Generationen zurück, der Vater vor der Mutter; Unbekannte fehlen. */
function vorfahrenbaum(baum: Stammbaum, person: Person, tiefe: number, weg: string): Knoten {
  const { vater, mutter } = tiefe > 0 ? vaterUndMutter(baum, person) : {};
  return { person, weg, aeste: [vater, mutter].flatMap((p, i) => (p ? [{ ...vorfahrenbaum(baum, p, tiefe - 1, `${weg}${i}`), wort: besonderesElternwort(person, p) }] : [])) };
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
 * Partner steht die Person allein, links die Seite des Vaters, rechts die der Mutter. `hochkant` fürs Handy: Das Paar
 * steht links untereinander und alle Vorfahren rechts davon, das braucht nur halb so viel Breite.
 */
export function berechneLeiter(baum: Stammbaum, person: Person, partner: Person | undefined, generationen: number, hochkant = false): Leiterbild {
  const schilder: Schild[] = [];
  const linien: string[] = [];
  const mitte = { x: 0, y: 0 };
  const setze = (k: Knoten, x: number, y: number) => schilder.push({ schluessel: k.weg, person: k.person, x, y, ...(k.wort && { wort: k.wort }) });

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
    if (hochkant) {
      const oben = verteile(links!, 1, 0, 0);
      const unten = verteile(rechts!, 1, 0, oben.frei + 12);
      linien.push(`M0,${oben.y + SCHILD.hoehe / 2}V${unten.y - SCHILD.hoehe / 2}`);
      mitte.y = (oben.y + unten.y) / 2;
    } else {
      const versatz = SCHILD.breite / 2 + 12;
      setze(links!, -versatz, 0);
      setze(rechts!, versatz, 0);
      linien.push(`M-12,0H12`);
      seite(links!.aeste, -1, -versatz);
      seite(rechts!.aeste, 1, versatz);
    }
  } else if (hochkant) {
    mitte.y = verteile(vorfahrenbaum(baum, person, generationen, "m"), 1, 0, 0).y;
  } else {
    const k = vorfahrenbaum(baum, person, generationen, "m");
    setze(k, 0, 0);
    seite(k.aeste.filter((a) => a.weg === "m0"), -1, 0);
    seite(k.aeste.filter((a) => a.weg === "m1"), 1, 0);
  }
  const [xs, ys] = [schilder.map((s) => s.x), schilder.map((s) => s.y)];
  const [x, y] = [Math.min(...xs) - SCHILD.breite / 2, Math.min(...ys) - SCHILD.hoehe / 2];
  return { schilder, linien, mitte, rahmen: { x, y, breite: Math.max(...xs) + SCHILD.breite / 2 - x, hoehe: Math.max(...ys) + SCHILD.hoehe / 2 - y } };
}
