/**
 * Partner übereinander: Alle, die über Partnerschaften zusammengehören, stehen in einer Spalte, bei den Vorfahren
 * beginnend. Hier steht nur, wo in der Spalte wer steht und wo Linien ankommen und weggehen; gezeichnet wird anderswo.
 * Quer wird ab der Mitte der Spalte gemessen, `lage` in Kastenhöhen ab der Mitte des ersten Kästchens.
 */
export type Punkt = [quer: number, lage: number];

/** Eine Partnerschaft oder ein Elternteil allein, soweit in der Spalte zu sehen. */
export interface Paarung<K> {
  schluessel: string;
  wer: K[];
  kinder: boolean;
}

export interface Ausgang {
  /** Der Weg der Linie zu den Kindern bis zum letzten Knick vor den Generationen. */
  weg: Punkt[];
  zeichen?: Punkt;
  /** Stehen die beiden nicht direkt übereinander, verbindet sie eine Klammer an der Seite. */
  klammer?: Punkt[];
}

export interface Stapel<K> {
  lagen: Map<K, number>;
  /** Lage des letzten Kästchens. */
  tiefe: number;
  /** Wo die Linie von den Eltern neben der Spalte herunterkommt; das erste Kästchen erreicht sie gerade von oben. */
  an: Map<K, { rechts: number; links?: number }>;
  familien: Map<string, Ausgang>;
  /** So viel braucht die Spalte auf jeder Seite über das Übliche hinaus. */
  extra: number;
}

/** Abstand der ersten Linie vom Rand des Kästchens, und von einer zur nächsten. */
const NEBEN = 20;
const SPUR = 16;
/** Mitte des Zeichens vor dem Rand: So bleibt der Text im Kästchen frei. */
const ZEICHEN = 12;
/** Zwischen zweien, die kein Paar sind, damit sie nicht wie eines aussehen. */
const KEIN_PAAR = 0.25;
/** Was weggeht, liegt etwas tiefer als das, was in der Mitte des Kästchens ankommt. */
const WEG = 0.25;
/** Reicht eine Seite nicht weiter hinaus, genügt der übliche Abstand zwischen Geschwistern. */
const UEBLICH = 24;

type Seite = -1 | 1;

/** Wer Eltern im Bild hat, steht oben; sonst bleibt die Reihe, wie sie ist. */
export const reiheVonOben = <K>(reihe: K[], eltern: ReadonlyMap<K, number>): K[] =>
  !eltern.has(reihe[0]!) && eltern.has(reihe.at(-1)!) ? [...reihe].reverse() : reihe;

/** `eltern`: wie viele Elternpaare jemand im Bild hat. */
export function staple<K>(reihe: K[], eltern: ReadonlyMap<K, number>, paarungen: Paarung<K>[], halbeBreite: number): Stapel<K> {
  const sindPaar = (a: K, b: K) => paarungen.some(({ wer }) => wer.length > 1 && wer.includes(a) && wer.includes(b));
  const lagen = new Map<K, number>();
  let tiefe = 0;
  reihe.forEach((k, i) => {
    if (i) tiefe += sindPaar(reihe[i - 1]!, k) ? 1 : 1 + KEIN_PAAR;
    lagen.set(k, tiefe);
  });

  const belegt: Record<Seite, { von: number; bis: number; spur: number }[]> = { [-1]: [], 1: [] };
  let weitest = 0;
  const trifft = (seite: Seite, von: number, bis: number) => belegt[seite].filter((b) => b.von <= bis && b.bis >= von);
  const lege = (seite: Seite, von: number, bis: number, ueberstand = 0) => {
    const spur = Math.max(0, ...trifft(seite, von, bis).map((b) => b.spur)) + 1;
    belegt[seite].push({ von, bis, spur });
    const abstand = NEBEN + (spur - 1) * SPUR;
    weitest = Math.max(weitest, abstand + ueberstand);
    return seite * (halbeBreite + abstand);
  };

  const an: Stapel<K>["an"] = new Map();
  for (const k of reihe.slice(1)) {
    const paare = eltern.get(k) ?? 0;
    if (!paare) continue;
    const rechts = lege(1, -Infinity, lagen.get(k)!);
    an.set(k, { rechts, ...(paare > 1 && { links: lege(-1, -Infinity, lagen.get(k)!) }) });
  }

  const nach = paarungen.map((p) => {
    const [a, b] = p.wer.map((k) => lagen.get(k)!).sort((x, y) => x - y) as [number, number?];
    const direkt = b !== undefined && Math.abs(reihe.indexOf(p.wer[0]!) - reihe.indexOf(p.wer[1]!)) === 1;
    return { p, a, b, direkt, ab: direkt ? (a + b!) / 2 : a + WEG };
  });
  // Unter der Spalte weg führt die Linie des letzten Paares, oder die des Einzelnen, wenn dort kein Paar endet.
  const unten = nach.find((n) => n.direkt && n.b === tiefe) ?? nach.find((n) => n.b === undefined && n.a === tiefe && n.p.kinder);
  const familien = new Map<string, Ausgang>();
  // Von unten nach oben: Was weiter oben weggeht, läuft außen vorbei.
  for (const n of [...nach].sort((x, y) => y.ab - x.ab || (x.b ?? 0) - (y.b ?? 0))) {
    const { p, a, b, direkt, ab } = n;
    if (n === unten) {
      familien.set(p.schluessel, { weg: [[0, tiefe]] });
      continue;
    }
    if (direkt && !p.kinder) {
      familien.set(p.schluessel, { weg: [] });
      continue;
    }
    if (b === undefined && !p.kinder) continue;
    const bis = p.kinder ? Infinity : b!;
    const seite: Seite = trifft(-1, ab, bis).length && !trifft(1, ab, bis).length ? 1 : -1;
    const klammer = b !== undefined && !direkt;
    const quer = lege(seite, ab, bis, klammer ? 18 : 0);
    familien.set(p.schluessel, {
      weg: klammer ? [[quer, b]] : [[0, ab], [quer, ab]],
      ...(direkt && { zeichen: [seite * (halbeBreite + ZEICHEN), (a + b!) / 2] as Punkt }),
      ...(klammer && { klammer: [[0, ab], [quer, ab], [quer, b], [0, b]] as Punkt[], zeichen: [quer, b - 0.5 - KEIN_PAAR / 2] as Punkt }),
    });
  }
  // Das Zeichen an der Naht auf die Seite, auf der keine Linie vorbeiläuft.
  for (const { p, direkt, ab } of nach) {
    const f = familien.get(p.schluessel);
    if (!f || !direkt || f.zeichen) continue;
    const frei = ([-1, 1] as const).find((s) => !trifft(s, ab, ab).length);
    f.zeichen = [frei ? frei * (halbeBreite + ZEICHEN) : -(halbeBreite - 22), ab];
  }
  return { lagen, tiefe, an, familien, extra: Math.max(0, weitest - UEBLICH) };
}
