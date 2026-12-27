import L from "leaflet";
import { useEffect, useRef } from "react";
import { erzeugeKarte } from "@/lib/karte";
import { WEGFARBEN } from "@/lib/wegfarben";
import { szenen, WACHSEN, type Ankunft, type Stelle, type Wanderung } from "@/model/wanderung";

const [PUNKT, SCHRIFT] = ["#285943", "#1d241d"];
const SCHRIFTART = '"Source Sans 3 Variable", sans-serif';
/** Näher zeigt der Ablauf keinen Ort; die Lage steht für ein Dorf, nicht für ein Haus. */
const NAECHSTE = 13;
/** Sekunden, bis die Karte beim neuen Ausschnitt ist. */
const FLUG = 1.1;

const sanft = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const grenzen = (stellen: Stelle[]) => L.latLngBounds(stellen.map((s) => [s.lat, s.lon]));

interface Props {
  wanderung: Wanderung;
  /** Sekunden seit Beginn. */
  zeit: () => number;
  spielt: boolean;
  /** Folgt die Karte dem Ablauf, oder hat jemand sie selbst verschoben? */
  folgt: boolean;
  onFolgt: (folgt: boolean) => void;
  gewaehlt?: string;
  onOrt: (schluessel: string | undefined) => void;
}

/** Straßenkarte, darüber eine Zeichenfläche mit den Wegen der Eltern und den Geburtsorten. */
export function Wanderkarte({ wanderung, zeit, spielt, folgt, onFolgt, gewaehlt, onOrt }: Props) {
  const feld = useRef<HTMLDivElement>(null);
  const jetzt = useRef({ zeit, spielt, folgt, onFolgt, gewaehlt, onOrt });
  const bild = useRef({ zeichne: () => {}, folge: () => {} });
  useEffect(() => {
    jetzt.current = { zeit, spielt, folgt, onFolgt, gewaehlt, onOrt };
  });

  useEffect(() => {
    // Erst laden, wenn die Karte steht: OpenStreetMap bittet darum, nur zu holen, was man auch sieht.
    const { karte, entferne } = erzeugeKarte(feld.current!, { karte: { zoomAnimation: false }, kacheln: { updateWhenZooming: false, updateWhenIdle: true, opacity: 0.72 } });
    const flaeche = document.createElement("canvas");
    // Über den Kacheln, aber unter den Knöpfen von Leaflet.
    flaeche.style.cssText = "position:absolute;inset:0;width:100%;height:100%;z-index:500;pointer-events:none";
    karte.getContainer().append(flaeche);
    const g = flaeche.getContext("2d")!;
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)");
    let selbstBewegt = false;
    let blicke = szenen(wanderung, () => 0);
    let aktuell = -1;

    const orte = new Map<string, { stelle: Stelle; ab: number; ankuenfte: Ankunft[] }>();
    for (const a of wanderung.ankuenfte) {
      for (const s of [a.ort, ...a.wege.map((w) => w.von)]) {
        const ab = a.zeit - (s === a.ort ? 0.3 : WACHSEN);
        const da = orte.get(s.schluessel);
        if (da) da.ab = Math.min(da.ab, ab);
        else orte.set(s.schluessel, { stelle: s, ab, ankuenfte: [] });
      }
      orte.get(a.ort.schluessel)!.ankuenfte.push(a);
    }
    const auf = (s: Stelle) => karte.latLngToContainerPoint([s.lat, s.lon]);
    const sichtbare = (t: number) => {
      const { x: b, y: h } = karte.getSize();
      return [...orte.values()].filter((o) => o.ab <= t).map((o) => {
        const da = o.ankuenfte.filter((a) => a.zeit <= t);
        const { x, y } = auf(o.stelle);
        return { stelle: o.stelle, zahl: da.length, x, y, r: 4 + 1.9 * Math.sqrt(da.length), neu: da.length > 0 && t - da.at(-1)!.zeit < 3 };
      }).filter((o) => o.x > -40 && o.x < b + 40 && o.y > -40 && o.y < h + 40);
    };

    /** Ein Weg als Bogen, soweit er schon gewachsen ist. */
    const zeichneWeg = (a: Ankunft, w: Ankunft["wege"][number], alter: number) => {
      const [von, bis] = [auf(w.von), auf(a.ort)];
      const [dx, dy] = [bis.x - von.x, bis.y - von.y];
      if (Math.hypot(dx, dy) < 1) return;
      // Vater und Mutter biegen verschieden aus, damit sich gleiche Wege nicht verdecken.
      const bug = (w.seite === "vater" ? 0.2 : -0.2) * (dx < 0 ? -1 : 1);
      const [cx, cy] = [(von.x + bis.x) / 2 + dy * bug, (von.y + bis.y) / 2 - dx * bug];
      const f = sanft((alter + WACHSEN) / WACHSEN);
      const frisch = Math.max(0, 1 - Math.max(0, alter) / 4);
      const spitze = { x: (1 - f) ** 2 * von.x + 2 * (1 - f) * f * cx + f * f * bis.x, y: (1 - f) ** 2 * von.y + 2 * (1 - f) * f * cy + f * f * bis.y };
      const zug = (farbe: string, breite: number, deckung: number) => {
        g.globalAlpha = deckung;
        g.strokeStyle = farbe;
        g.lineWidth = breite;
        g.beginPath();
        g.moveTo(von.x, von.y);
        g.quadraticCurveTo(von.x + (cx - von.x) * f, von.y + (cy - von.y) * f, spitze.x, spitze.y);
        g.stroke();
      };
      const ruhe = wanderung.dicht ? 0.3 : 0.6;
      g.setLineDash([]);
      // Heller Rand, damit die Linie auch über Straßen und Wald auffällt.
      zug("#fff", 5 + 3 * frisch, wanderung.dicht ? 0.85 * frisch : 0.5 + 0.4 * frisch);
      g.setLineDash(w.von.ungefaehr || a.ort.ungefaehr ? [6, 7] : []);
      zug(WEGFARBEN[w.seite], 2 + 2 * frisch, ruhe + (1 - ruhe) * frisch);
      if (f <= 0 || f >= 1) return;
      g.globalAlpha = 1;
      g.fillStyle = WEGFARBEN[w.seite];
      g.beginPath();
      g.arc(spitze.x, spitze.y, 5, 0, 7);
      g.fill();
    };

    const zeichneNamen = (liste: ReturnType<typeof sichtbare>) => {
      const breiteKarte = karte.getSize().x;
      const wichtig = (o: (typeof liste)[number]) => (o.stelle.schluessel === jetzt.current.gewaehlt ? 2e4 : 0) + (o.neu ? 1e4 : 0) + o.zahl;
      const belegt: [number, number, number, number][] = [];
      g.textBaseline = "middle";
      g.lineJoin = "round";
      for (const o of [...liste].sort((p, q) => wichtig(q) - wichtig(p))) {
        g.font = o.neu ? `700 18px ${SCHRIFTART}` : `600 15px ${SCHRIFTART}`;
        const name = o.stelle.ungefaehr ? `irgendwo in ${o.stelle.name}` : o.stelle.name;
        const w = g.measureText(name).width;
        const lagen = [[o.x + o.r + 6, o.y], [o.x - o.r - 6 - w, o.y], [o.x - w / 2, o.y - o.r - 13], [o.x - w / 2, o.y + o.r + 13]] as const;
        const frei = lagen.find(([x, y]) => x > 4 && x + w < breiteKarte - 4 && belegt.every(([l, ob, r, un]) => x + w < l || x > r || y + 10 < ob || y - 10 > un));
        if (!frei) continue;
        belegt.push([frei[0] - 3, frei[1] - 10, frei[0] + w + 3, frei[1] + 10]);
        g.strokeStyle = "rgba(255,255,255,.92)";
        g.lineWidth = 5;
        g.strokeText(name, ...frei);
        g.fillStyle = SCHRIFT;
        g.fillText(name, ...frei);
      }
    };

    const zeichne = () => {
      const { x: b, y: h } = karte.getSize();
      const dichte = Math.min(window.devicePixelRatio || 1, 2);
      if (flaeche.width !== Math.round(b * dichte) || flaeche.height !== Math.round(h * dichte)) {
        flaeche.width = Math.round(b * dichte);
        flaeche.height = Math.round(h * dichte);
      }
      g.setTransform(dichte, 0, 0, dichte, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, b, h);
      g.lineCap = "round";
      const t = jetzt.current.zeit();
      for (const a of wanderung.ankuenfte) {
        const alter = t - a.zeit;
        if (alter < -WACHSEN) break;
        for (const w of a.wege) if (w.von.schluessel !== a.ort.schluessel) zeichneWeg(a, w, alter);
        const ring = (alter + 0.1) / 1.9;
        if (ring < 0 || ring > 1) continue;
        // Ein Ring, wenn das Kind zur Welt kommt.
        const { x, y } = auf(a.ort);
        g.setLineDash([]);
        g.globalAlpha = 1 - ring;
        g.strokeStyle = PUNKT;
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(x, y, 6 + 26 * sanft(ring), 0, 7);
        g.stroke();
      }
      g.globalAlpha = 1;
      const liste = sichtbare(t);
      for (const o of liste) {
        g.setLineDash(o.stelle.ungefaehr ? [3, 3] : []);
        g.beginPath();
        g.arc(o.x, o.y, o.r, 0, 7);
        g.fillStyle = o.stelle.ungefaehr ? "rgba(255,255,255,.7)" : PUNKT;
        g.fill();
        g.strokeStyle = o.stelle.ungefaehr ? PUNKT : "#fff";
        g.lineWidth = 2;
        g.stroke();
        if (o.stelle.schluessel !== jetzt.current.gewaehlt) continue;
        g.setLineDash([]);
        g.strokeStyle = SCHRIFT;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(o.x, o.y, o.r + 4, 0, 7);
        g.stroke();
      }
      g.setLineDash([]);
      zeichneNamen(liste);
    };

    /** Bringt die Karte zum Ausschnitt, der gerade gilt. */
    const folge = () => {
      if (!jetzt.current.folgt) return;
      const stelle = blicke.findLastIndex((s) => s.ab <= jetzt.current.zeit());
      if (stelle < 0 || stelle === aktuell) return;
      aktuell = stelle;
      const ziel = grenzen(blicke[stelle]!.stellen);
      const zoom = Math.min(karte.getBoundsZoom(ziel, false, rand()), NAECHSTE);
      karte.stop();
      // Erst jetzt, denn auch das Anhalten meldet sich als beendete Bewegung.
      selbstBewegt = true;
      if (jetzt.current.spielt && !ruhig.matches) karte.flyTo(ziel.getCenter(), zoom, { duration: FLUG });
      else {
        karte.setView(ziel.getCenter(), zoom, { animate: false });
        selbstBewegt = false;
      }
    };
    /** Platz am Rand für Jahreszahl und Ortsnamen. */
    const rand = () => {
      const { x, y } = karte.getSize();
      return L.point(Math.min(220, x * 0.3), Math.min(180, y * 0.3));
    };
    const rechne = () => {
      blicke = szenen(wanderung, (stellen) => Math.min(karte.getBoundsZoom(grenzen(stellen), false, rand()), NAECHSTE));
      aktuell = -1;
      folge();
      zeichne();
    };
    const vonHand = () => {
      if (jetzt.current.folgt) jetzt.current.onFolgt(false);
    };
    karte.on("move zoom", zeichne);
    karte.on("moveend", () => void (selbstBewegt = false));
    karte.on("dragstart", vonHand);
    karte.on("zoomstart", () => {
      if (!selbstBewegt) vonHand();
    });
    karte.on("resize", rechne);
    karte.on("click", ({ containerPoint: { x, y } }) => {
      const nahe = sichtbare(jetzt.current.zeit()).map((o) => ({ o, d: Math.hypot(o.x - x, o.y - y) })).filter(({ o, d }) => d < Math.max(22, o.r + 6));
      jetzt.current.onOrt(nahe.sort((p, q) => p.d - q.d)[0]?.o.stelle.schluessel);
    });
    bild.current = {
      zeichne,
      folge: () => {
        if (!jetzt.current.folgt) aktuell = -1;
        folge();
      },
    };
    rechne();
    void document.fonts.ready.then(zeichne);
    return () => {
      bild.current = { zeichne: () => {}, folge: () => {} };
      karte.stop();
      entferne();
    };
  }, [wanderung]);

  // Bei jedem neuen Zeitpunkt, und beim Abspielen durchgehend.
  useEffect(() => {
    bild.current.folge();
    bild.current.zeichne();
  });
  useEffect(() => {
    if (!spielt) return;
    let bitte = requestAnimationFrame(function schleife() {
      bild.current.folge();
      bild.current.zeichne();
      bitte = requestAnimationFrame(schleife);
    });
    return () => cancelAnimationFrame(bitte);
  }, [spielt]);

  return (
    <div className="absolute inset-0 isolate">
      <div ref={feld} role="region" aria-label="Karte mit den Wegen der Familie" className="size-full font-sans! text-base!" />
    </div>
  );
}
