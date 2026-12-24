import type { Baumbild, Kasten, Linie } from "@/model/baumlayout";
import { KLEINER_KASTEN } from "@/model/gesamtlayout";

/** Alle Maße in Millimetern, wenn nicht anders gesagt. Drucker lassen rundum einige Millimeter frei. */
export const RAND = 10;
/** So viel ist am rechten und unteren Rand noch einmal zu sehen wie auf dem nächsten Blatt: Dort wird geklebt. */
export const KLEBERAND = 10;
/** Freier Platz rund um das Bild. */
const LUFT = 6;
/** Größer als 200 Zoll kann eine PDF-Seite nicht sein. */
export const LAENGSTE_SEITE = 5000;

export const PAPIERE = { a4: { kurz: 210, lang: 297 }, a3: { kurz: 297, lang: 420 } };
export type Papier = keyof typeof PAPIERE;

/** Schrift im Kästchen ist 18 Einheiten hoch; ein Punkt sind 0,3528 mm. */
export const mmJeEinheit = (punkt: number) => (punkt * 0.3528) / 18;

export interface Blatt {
  /** Beide ab 1; Lücken bleiben, damit die Nummer zur Stelle im Plan passt. */
  reihe: number;
  spalte: number;
  /** Linke obere Ecke auf dem Poster. */
  x: number;
  y: number;
  /** Hier liegt ein Nachbarblatt darunter, also vor dem Kleben abschneiden. */
  links: boolean;
  oben: boolean;
  kaesten: Kasten[];
  linien: Linie[];
}

export interface Poster {
  /** Millimeter je Einheit des Baumbilds. */
  mm: number;
  breite: number;
  hoehe: number;
  /** Papiermaß in der gewählten Lage. */
  seite: { breite: number; hoehe: number };
  /** Bedruckter Teil eines Blattes. */
  nutzbar: { breite: number; hoehe: number };
  reihen: number;
  spalten: number;
  blaetter: Blatt[];
}

export const posterstelle = ({ rahmen }: Baumbild, mm: number, x: number, y: number) => ({
  x: (x - rahmen.x) * mm + LUFT,
  y: (y - rahmen.y) * mm + LUFT,
});

function postermass({ rahmen }: Baumbild, mm: number) {
  return { mm, breite: rahmen.breite * mm + 2 * LUFT, hoehe: rahmen.hoehe * mm + 2 * LUFT };
}

/** Alles auf einer Seite, für den Copyshop. */
export function alsEinBlatt(bild: Baumbild, punkt: number): Poster {
  const mass = postermass(bild, mmJeEinheit(punkt));
  const { breite, hoehe } = mass;
  return {
    ...mass,
    seite: { breite: Math.ceil(breite + 2 * RAND), hoehe: Math.ceil(hoehe + 2 * RAND) },
    nutzbar: { breite, hoehe },
    reihen: 1,
    spalten: 1,
    blaetter: [{ reihe: 1, spalte: 1, x: 0, y: 0, links: false, oben: false, kaesten: bild.kaesten, linien: bild.linien }],
  };
}

/** Auf mehrere Blätter, hoch oder quer, je nachdem, was weniger Papier braucht. Leere Blätter fallen weg. */
export function teileAuf(bild: Baumbild, punkt: number, papier: Papier): Poster {
  const { kurz, lang } = PAPIERE[papier];
  // Ein paar Prozent kleiner sieht niemand, spart aber oft eine ganze Reihe fast leerer Blätter.
  const moeglich = [1, 0.98, 0.96, 0.94, 0.92, 0.9].flatMap((faktor) => [
    zerlege(bild, punkt * faktor, { breite: lang, hoehe: kurz }),
    zerlege(bild, punkt * faktor, { breite: kurz, hoehe: lang }),
  ]);
  return moeglich.reduce((bester, p) => (p.blaetter.length < bester.blaetter.length ? p : bester));
}

function zerlege(bild: Baumbild, punkt: number, seite: Poster["seite"]): Poster {
  const mass = postermass(bild, mmJeEinheit(punkt));
  const nutzbar = { breite: seite.breite - 2 * RAND, hoehe: seite.hoehe - 2 * RAND };
  const schritt = { x: nutzbar.breite - KLEBERAND, y: nutzbar.hoehe - KLEBERAND };
  const spalten = Math.max(1, Math.ceil((mass.breite - KLEBERAND) / schritt.x));
  const reihen = Math.max(1, Math.ceil((mass.hoehe - KLEBERAND) / schritt.y));
  const formen = [
    ...bild.kaesten.map((kasten) => ({ kasten, flaechen: [kastenflaeche(bild, mass.mm, kasten)] })),
    ...bild.linien.map((linie) => ({ linie, flaechen: linienflaechen(bild, mass.mm, linie) })),
  ];

  const blaetter: Blatt[] = [];
  for (let r = 0; r < reihen; r++) {
    for (let s = 0; s < spalten; s++) {
      const [x, y] = [s * schritt.x, r * schritt.y];
      const ganz = { x0: x, y0: y, x1: x + nutzbar.breite, y1: y + nutzbar.hoehe };
      // Was nur auf dem Kleberand liegt, zeigt schon das Blatt davor.
      const eigen = { ...ganz, x0: s ? x + KLEBERAND : x, y0: r ? y + KLEBERAND : y };
      if (!formen.some((f) => f.flaechen.some((a) => trifft(a, eigen)))) continue;
      const drin = formen.filter((f) => f.flaechen.some((a) => trifft(a, ganz)));
      blaetter.push({
        reihe: r + 1,
        spalte: s + 1,
        x,
        y,
        links: false,
        oben: false,
        kaesten: drin.flatMap((f) => ("kasten" in f ? [f.kasten] : [])),
        linien: drin.flatMap((f) => ("linie" in f ? [f.linie] : [])),
      });
    }
  }
  const da = new Set(blaetter.map((b) => `${b.reihe}/${b.spalte}`));
  for (const b of blaetter) {
    b.links = da.has(`${b.reihe}/${b.spalte - 1}`);
    b.oben = da.has(`${b.reihe - 1}/${b.spalte}`);
  }
  return { ...mass, seite, nutzbar, reihen, spalten, blaetter };
}

interface Flaeche {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const trifft = (a: Flaeche, b: Flaeche) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** Samt Rahmen und Schatten, daher etwas größer als das Kästchen. */
function kastenflaeche(bild: Baumbild, mm: number, { x, y }: Kasten): Flaeche {
  const [b, h] = [KLEINER_KASTEN.breite / 2 + 3, KLEINER_KASTEN.hoehe / 2 + 3];
  const [von, bis] = [posterstelle(bild, mm, x - b, y - h), posterstelle(bild, mm, x + b, y + h)];
  return { x0: von.x, y0: von.y, x1: bis.x, y1: bis.y };
}

/** Je Teilstück eine Fläche: Das Rechteck um den ganzen Linienzug wäre bei Winkeln großteils leer. */
function linienflaechen(bild: Baumbild, mm: number, { pfad, zeichen }: Linie): Flaeche[] {
  const punkte = pfad
    .slice(1)
    .split("L")
    .map((p) => p.split(",").map(Number) as [number, number]);
  // Halbe Linienbreite, bei Paaren reicht das Zeichen weiter hinaus.
  const dick = zeichen ? 18 : 4;
  return punkte.slice(1).map(([x, y], i) => {
    const [vx, vy] = punkte[i]!;
    const von = posterstelle(bild, mm, Math.min(x, vx) - dick, Math.min(y, vy) - dick);
    const bis = posterstelle(bild, mm, Math.max(x, vx) + dick, Math.max(y, vy) + dick);
    return { x0: von.x, y0: von.y, x1: bis.x, y1: bis.y };
  });
}
