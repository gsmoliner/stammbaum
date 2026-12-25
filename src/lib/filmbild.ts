import { ereignis, kurzName } from "@/model/abfragen";
import { zeigeJahr } from "@/model/datum";
import { leuchtetAb, type Film, type Filmpunkt, type Kamera } from "@/model/film";

/** Eigene, dunkle Farben wie im Kino, unabhängig vom Farbprofil. */
const FARBEN = { oben: "#0b1222", unten: "#18233c", mensch: "255, 236, 200", ahn: "255, 200, 96", kuehl: "132, 146, 184", schrift: "#f7f0de", leise: "#b8bed0" };

export interface Flaeche {
  breite: number;
  hoehe: number;
}

export interface Schild {
  punkt: Filmpunkt;
  text: string;
  jahr: string;
  breite: number;
  bild?: HTMLImageElement;
}

const SCHILD_DAUER = 3.4;
const RAND = 0.04;

const grenze = (w: number, von = 0, bis = 1) => Math.min(bis, Math.max(von, w));
/** Weicher Übergang von 0 auf 1. */
const sanft = (t: number, von: number, bis: number) => {
  const f = grenze((t - von) / (bis - von || 1));
  return f * f * (3 - 2 * f);
};

export const istSchmal = ({ breite }: Flaeche) => breite < 700;

/** Rechnet eine Stelle des Films auf den Schirm um. Oben bleibt Platz für Namen (am Handy auch für das Jahr), unten für die Knöpfe. */
function schirm({ breite, hoehe }: Flaeche, k: Kamera) {
  const oben = istSchmal({ breite, hoehe }) ? 0.27 : 0.12;
  const [w, h] = [breite * (1 - 2 * RAND), hoehe * (0.84 - oben)];
  const [mx, my] = [breite / 2, hoehe * oben + h / 2];
  return (p: { x: number; y: number }): [number, number] => [mx + (p.x - k.x) * k.zoom * w, my - (p.y - k.y) * k.zoom * h];
}

const schriftgrad = (f: Flaeche) => grenze(Math.min(f.breite, f.hoehe) / 42, 16, 30);
const schrift = (grad: number, fett = false) => `${fett ? "600 " : ""}${grad}px "Source Serif 4 Variable", Georgia, serif`;

/**
 * Welche Namen eingeblendet werden. Für alle wäre kein Platz: zuerst die Vorfahren und alle mit Foto, dann die übrigen,
 * soweit sich nichts überdeckt. Im Voraus gewählt, damit kein Name mitten im Lesen verschwindet.
 */
export function waehleSchilder(ctx: CanvasRenderingContext2D, film: Film, kamera: (t: number) => Kamera, flaeche: Flaeche, bilder: Map<string, HTMLImageElement>): Schild[] {
  const grad = schriftgrad(flaeche);
  const hoechstens = istSchmal(flaeche) ? 4 : 9;
  const gewaehlt: { schild: Schild; kasten: [number, number, number, number] }[] = [];
  const rang = (p: Filmpunkt) => (bilder.has(p.person.id) ? 0 : 1) + (p.ahn === undefined ? 2 : 0);
  ctx.font = schrift(grad, true);
  for (const punkt of [...film.punkte].sort((a, b) => rang(a) - rang(b) || a.zeit - b.zeit)) {
    const datum = ereignis(punkt.person, "geburt")?.datum;
    const text = kurzName(punkt.person);
    const breite = ctx.measureText(text).width;
    if (breite > flaeche.breite * 0.9) continue;
    const [x, y] = schirm(flaeche, kamera(punkt.zeit + 1))(punkt);
    const bild = bilder.get(punkt.person.id);
    const links = mitteFuer(x, breite, flaeche) - breite / 2;
    const kasten: [number, number, number, number] = [links - 8, y - grad * (bild ? 7.4 : 3.4), links + breite + 8, y + grad];
    const gleichzeitig = gewaehlt.filter((g) => Math.abs(g.schild.punkt.zeit - punkt.zeit) < SCHILD_DAUER);
    if (gleichzeitig.length >= hoechstens) continue;
    if (gleichzeitig.some(({ kasten: k }) => kasten[0] < k[2] && k[0] < kasten[2] && kasten[1] < k[3] && k[1] < kasten[3])) continue;
    gewaehlt.push({ schild: { punkt, text, jahr: datum && !punkt.ungefaehr ? zeigeJahr(datum) : "", breite, bild }, kasten });
  }
  return gewaehlt.map((g) => g.schild);
}

const mitteFuer = (x: number, breite: number, f: Flaeche) => grenze(x, breite / 2 + 10, f.breite - breite / 2 - 10);

/** Lichtpunkt als fertiges Bild: Ein Schein je Punkt und Bild neu gerechnet wäre für ältere Geräte zu langsam. */
function schein(farbe: string): HTMLCanvasElement {
  const bild = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
  const ctx = bild.getContext("2d")!;
  const verlauf = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stelle, deckung] of [[0, 0.9], [0.15, 0.5], [0.4, 0.14], [1, 0]] as const) verlauf.addColorStop(stelle, `rgba(${farbe}, ${deckung})`);
  ctx.fillStyle = verlauf;
  ctx.fillRect(0, 0, 128, 128);
  return bild;
}

// Feste „Sterne“ im Hintergrund, bei jedem Abspielen dieselben.
const STAUB = Array.from({ length: 90 }, (_, i) => ({ x: (i * 0.618034) % 1, y: (i * 0.754878) % 1, tiefe: 0.15 + ((i * 0.37) % 0.35) }));

export function macheMaler(ctx: CanvasRenderingContext2D, film: Film) {
  const scheine = { mensch: schein(FARBEN.mensch), ahn: schein(FARBEN.ahn) };
  const spalten = new Set(film.punkte.map((p) => Math.round(p.x * 400))).size;
  const [von, bis] = film.jahre;
  const schritt = bis - von > 120 ? 50 : 20;
  const jahre: number[] = [];
  for (let j = Math.ceil(von / schritt) * schritt; j < bis; j += schritt) jahre.push(j);

  /** Zeichnet den Film zum Zeitpunkt `t`. Nichts hängt vom vorigen Bild ab. */
  return (t: number, flaeche: Flaeche, kamera: Kamera, schilder: Schild[], ruhig: boolean) => {
    const { breite, hoehe } = flaeche;
    const auf = schirm(flaeche, kamera);
    const grund = ctx.createLinearGradient(0, 0, 0, hoehe);
    grund.addColorStop(0, FARBEN.oben);
    grund.addColorStop(1, FARBEN.unten);
    ctx.globalAlpha = 1;
    ctx.fillStyle = grund;
    ctx.fillRect(0, 0, breite, hoehe);

    ctx.fillStyle = `rgb(${FARBEN.mensch})`;
    for (const s of STAUB) {
      ctx.globalAlpha = s.tiefe * 0.7;
      const [x, y] = [s.x - kamera.x * s.tiefe * 0.3, s.y + kamera.y * s.tiefe * 0.3].map((w) => ((w % 1) + 1) % 1) as [number, number];
      ctx.fillRect(x * breite, y * hoehe, 1.5, 1.5);
    }

    // Im Schlussteil treten alle außer den Vorfahren zurück und kommen am Ende wieder.
    const wegHell = sanft(t, film.weg, film.weg + 1) * (1 - sanft(t, film.schluss, film.schluss + 2));
    const alleHell = sanft(t, film.schluss, film.schluss + 2.5);
    const gross = grenze(((breite * 0.92) / spalten) * 0.65, 2.2, 7) * kamera.zoom ** 0.55;

    // Jahre als feine Linien, sobald sie erreicht sind.
    ctx.font = schrift(grenze(schriftgrad(flaeche) * 0.8, 14, 20));
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    for (const j of jahre) {
      const da = sanft(t, film.zeitVon(j), film.zeitVon(j) + 1) * (1 - sanft(t, film.portraet - 2, film.portraet) + alleHell);
      const y = auf({ x: 0, y: hoeheVon(film, j) })[1];
      if (!da || y < 0 || y > hoehe * 0.86) continue;
      ctx.globalAlpha = 0.16 * da;
      ctx.fillStyle = FARBEN.leise;
      ctx.fillRect(0, y, breite, 1);
      ctx.globalAlpha = 0.75 * da;
      ctx.fillText(String(j), breite - 10, y - 5);
    }

    ctx.lineCap = "round";
    for (const l of film.linien) {
      const f = sanft(t, ...l.zeit);
      if (!f) continue;
      const leuchtet = l.ahn === undefined ? 0 : wegHell * sanft(t, leuchtetAb(film, l.ahn) - 0.8, leuchtetAb(film, l.ahn));
      const [[x1, y1], [x2, y2]] = [auf(l.von), auf(l.zu)];
      if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > breite) continue;
      const frisch = 1 - sanft(t, l.zeit[1], l.zeit[1] + 2.5);
      const grundton = (0.38 + 0.35 * frisch) * (1 - 0.72 * wegHell) + 0.12 * alleHell;
      ctx.beginPath();
      if (l.art === "paar") {
        // Von beiden Seiten aufeinander zu.
        const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + (mx - x1) * f, y1 + (my - y1) * f);
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 + (mx - x2) * f, y2 + (my - y2) * f);
      } else {
        zweig(ctx, x1, y1, x2, y2, f);
      }
      const strich = (farbe: string, deckung: number, dicke: number) => {
        ctx.strokeStyle = `rgb(${farbe})`;
        ctx.globalAlpha = grenze(deckung);
        ctx.lineWidth = dicke;
        ctx.stroke();
      };
      strich(l.art === "paar" ? FARBEN.mensch : FARBEN.kuehl, grundton, Math.max(1, gross * 0.28));
      if (leuchtet) {
        strich(FARBEN.ahn, 0.22 * leuchtet, gross * 1.7 + 3);
        strich(FARBEN.ahn, 0.95 * leuchtet, Math.max(1.5, gross * 0.42));
      }
      if (l.hochzeit && !ruhig && t < l.zeit[1] + 1.8 && t > l.zeit[1]) {
        const alter = (t - l.zeit[1]) / 1.8;
        ctx.beginPath();
        ctx.arc((x1 + x2) / 2, (y1 + y2) / 2, gross * (1 + 5 * alter), 0, 7);
        strich(FARBEN.ahn, 0.8 * (1 - alter), 1.5);
      }
    }

    for (const p of film.punkte) {
      if (t < p.zeit) break;
      const [x, y] = auf(p);
      if (x < -80 || x > breite + 80 || y < -80 || y > hoehe + 80) continue;
      const alter = t - p.zeit;
      const tot = p.verblasst ? sanft(t, ...p.verblasst) : 0;
      const ahn = p.ahn === undefined ? 0 : wegHell * sanft(t, leuchtetAb(film, p.ahn) - 0.3, leuchtetAb(film, p.ahn) + 0.3);
      const kraft = Math.max((1 - 0.58 * tot) * (1 - 0.65 * wegHell), ahn, 0.85 * alleHell) * sanft(alter, 0, 0.35);
      const blitz = ruhig ? 0 : Math.max(0, 1 - alter / 1.6);
      const r = gross * (1 + 0.35 * ahn + (p === film.held ? 0.5 * wegHell : 0));
      const glanz = r * (5 + 8 * blitz + 4 * ahn);
      ctx.globalAlpha = grenze(kraft * (0.55 + 0.45 * blitz));
      ctx.drawImage(ahn > 0.3 ? scheine.ahn : scheine.mensch, x - glanz, y - glanz, 2 * glanz, 2 * glanz);
      ctx.globalAlpha = grenze(kraft);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      const farbe = ahn > 0.3 ? FARBEN.ahn : tot > 0.6 && !alleHell ? FARBEN.kuehl : FARBEN.mensch;
      if (p.ungefaehr) {
        // Der Ring sagt: Geburtsjahr nicht eingetragen.
        ctx.fillStyle = FARBEN.unten;
        ctx.fill();
        ctx.strokeStyle = `rgb(${farbe})`;
        ctx.lineWidth = Math.max(1, r * 0.35);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgb(${farbe})`;
        ctx.fill();
      }
    }

    const grad = schriftgrad(flaeche);
    ctx.textAlign = "center";
    for (const s of schilder) {
      const alter = t - s.punkt.zeit;
      if (alter < 0 || alter > SCHILD_DAUER || t > film.weg + 1) continue;
      const [x, y] = auf(s.punkt);
      const da = sanft(alter, 0.1, 0.6) * (1 - sanft(alter, SCHILD_DAUER - 0.7, SCHILD_DAUER)) * (1 - sanft(t, film.weg, film.weg + 1));
      const mitte = mitteFuer(x, s.breite, flaeche);
      const unten = y - gross - grad * (s.jahr ? 1.75 : 0.8);
      ctx.globalAlpha = da;
      // Dunkler Rand, damit der Name auch über Linien lesbar bleibt.
      ctx.strokeStyle = FARBEN.oben;
      ctx.lineWidth = grad * 0.3;
      ctx.lineJoin = "round";
      ctx.font = schrift(grad, true);
      ctx.strokeText(s.text, mitte, unten);
      ctx.fillStyle = FARBEN.schrift;
      ctx.fillText(s.text, mitte, unten);
      if (s.jahr) {
        ctx.font = schrift(grad * 0.85);
        ctx.strokeText(s.jahr, mitte, unten + grad * 1.05);
        ctx.fillStyle = `rgb(${FARBEN.ahn})`;
        ctx.fillText(s.jahr, mitte, unten + grad * 1.05);
      }
      if (s.bild) bildnis(ctx, s.bild, mitte, unten - grad * 3.1, grad * 2);
    }
    ctx.globalAlpha = 1;
  };
}

/** Höhe eines Jahres im Bild, passend zu den Punkten. */
const hoeheVon = (film: Film, jahr: number) => {
  const [unten, oben] = [film.zeitVon(film.jahre[0]), film.zeitVon(film.jahre[1] + 1)];
  return (film.zeitVon(jahr) - unten) / (oben - unten);
};

/** Geschwungener Zweig, bis zum Anteil `f` gezeichnet (Teilung nach de Casteljau). */
function zweig(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, f: number) {
  const my = (y1 + y2) / 2;
  const misch = (a: number, b: number) => a + (b - a) * f;
  const kurve = (a: number, b: number, c: number, d: number) => {
    const [ab, bc, cd] = [misch(a, b), misch(b, c), misch(c, d)];
    const [abc, bcd] = [misch(ab, bc), misch(bc, cd)];
    return [ab, abc, misch(abc, bcd)] as const;
  };
  const [ax, bx, cx] = kurve(x1, x1, x2, x2);
  const [ay, by, cy] = kurve(y1, my, my, y2);
  ctx.moveTo(x1, y1);
  ctx.bezierCurveTo(ax, ay, bx, by, cx, cy);
}

function bildnis(ctx: CanvasRenderingContext2D, bild: HTMLImageElement, x: number, y: number, r: number) {
  const seite = Math.min(bild.naturalWidth, bild.naturalHeight);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.clip();
  // Wie bei `Bildnis`: Köpfe sind meist im oberen Teil.
  ctx.drawImage(bild, (bild.naturalWidth - seite) / 2, (bild.naturalHeight - seite) / 4, seite, seite, x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.strokeStyle = `rgb(${FARBEN.ahn})`;
  ctx.lineWidth = 2;
  ctx.stroke();
}
