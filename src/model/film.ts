import { elternVon, ereignis, familienVon, geschwisterVon, kinderVon, lebtVielleicht, partnerIds, partnerIn, vorfahrenIds } from "@/model/abfragen";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import type { Person, Stammbaum } from "@/model/typen";
import { lebenslaeufe } from "@/model/zeitregler";

/** Alle Zeiten in Sekunden ab Filmbeginn, alle Stellen zwischen 0 und 1; oben ist 1, der Stammbaum wächst hinauf. */
export interface Filmpunkt {
  person: Person;
  x: number;
  y: number;
  zeit: number;
  /** Kein Geburtsjahr eingetragen: nach den Verwandten eingereiht, im Film nur als Ring ohne Jahr. */
  ungefaehr: boolean;
  /** Von hier bis dort verblasst der Punkt. Ist kein Sterbejahr eingetragen, dauert das entsprechend lang. */
  verblasst?: [von: number, bis: number];
  /** Generationen bis zur Hauptperson, 0 ist sie selbst; fehlt bei allen, die keine Vorfahren sind. */
  ahn?: number;
}

export interface Filmlinie {
  art: "paar" | "kind";
  von: { x: number; y: number };
  zu: { x: number; y: number };
  /** Zeichnet sich in dieser Spanne. */
  zeit: [von: number, bis: number];
  /** Eingetragene Heirat mit Jahr: leuchtet dann auf. */
  hochzeit?: boolean;
  /** Gehört zum Weg der Vorfahren, mit der Generation des jüngeren Endes. */
  ahn?: number;
}

export interface Film {
  punkte: Filmpunkt[];
  linien: Filmlinie[];
  held: Filmpunkt;
  /** Vorfahren der Hauptperson und wie viele Generationen sie zurückreichen. */
  vorfahren: number;
  generationen: number;
  jahre: [von: number, bis: number];
  /** Jahr zu einem Zeitpunkt im Film und umgekehrt. */
  jahrBei: (zeit: number) => number;
  zeitVon: (jahr: number) => number;
  /** Ab hier leuchtet der Weg der Vorfahren auf, dann steht die Hauptperson groß da, dann noch einmal alle. */
  weg: number;
  portraet: number;
  schluss: number;
  dauer: number;
}

const VORSPANN = 1.5;
const GENERATION = 28;
const HOECHSTALTER = 110;
/** Kurz vor der Geburt beginnt die Linie zu wachsen und kommt mit ihr an. */
const WACHSEN = 1.1;
const PORTRAET = 7;
const SCHLUSS = 7;

interface Geburt {
  jahr: number;
  ungefaehr: boolean;
}

/**
 * Wann jemand im Film erscheint. Fehlt das Geburtsjahr, richtet es sich nach Kindern, Partnern, Eltern und Geschwistern.
 * Diese Zahl dient nur der Reihenfolge und wird nirgends angezeigt.
 */
function geburten(baum: Stammbaum, spaetestens: Map<string, number>, heuer: number): Map<string, Geburt> {
  const personen = Object.values(baum.personen);
  const jahre = new Map<string, Geburt>();
  for (const p of personen) {
    const datum = ereignis(p, "geburt")?.datum;
    if (datum?.von && datum.art !== "freitext") jahre.set(p.id, { jahr: datum.von.j + ((datum.von.m ?? 6.5) - 1) / 12, ungefaehr: false });
  }
  let offen = personen.filter((p) => !jahre.has(p.id));
  while (offen.length) {
    const neu = new Map<string, Geburt>();
    for (const p of offen) {
      const bekannt = (wer: (Person | undefined)[]) => wer.flatMap((q) => (q && jahre.get(q.id)?.jahr) ?? []);
      const familien = familienVon(baum, p);
      const kinder = bekannt(familien.flatMap((f) => kinderVon(baum, f)));
      const partner = bekannt(familien.map((f) => partnerIn(baum, f, p)));
      const eltern = bekannt(elternVon(baum, p));
      const geschwister = bekannt(geschwisterVon(baum, p).map((g) => g.person));
      const jahr =
        kinder.length ? Math.min(...kinder) - GENERATION
        : partner.length ? partner[0]!
        : geschwister.length ? geschwister.reduce((a, b) => a + b, 0) / geschwister.length
        : eltern.length ? Math.max(...eltern) + GENERATION
        : undefined;
      if (jahr !== undefined) neu.set(p.id, { jahr: Math.min(jahr, spaetestens.get(p.id) ?? heuer), ungefaehr: true });
    }
    // Wer mit niemandem verbunden ist: nach eigenen Ereignissen, sonst in der Mitte.
    if (!neu.size) {
      const alle = [...jahre.values()].map((g) => g.jahr).sort((a, b) => a - b);
      const mitte = alle[Math.floor(alle.length / 2)] ?? heuer;
      const p = offen.find((q) => spaetestens.has(q.id)) ?? offen[0]!;
      neu.set(p.id, { jahr: spaetestens.get(p.id) ?? mitte, ungefaehr: true });
    }
    neu.forEach((g, id) => jahre.set(id, g));
    offen = offen.filter((p) => !jahre.has(p.id));
  }
  return jahre;
}

/** Verteilt die Jahre auf die Filmzeit: Wo viele geboren werden, läuft sie langsamer. */
function zeitplan(geboren: number[], von: number, bis: number, sekunden: number) {
  const n = bis - von + 1;
  const jeJahr = new Array<number>(n).fill(0);
  for (const j of geboren) jeJahr[Math.floor(j) - von]!++;
  // Über mehrere Jahre gemittelt, damit das Tempo nicht ruckt.
  const gewicht = jeJahr.map((_, i) => {
    const fenster = jeJahr.slice(Math.max(0, i - 4), i + 5);
    return fenster.reduce((a, b) => a + b, 0) / fenster.length + (0.5 * geboren.length) / n;
  });
  const summe = gewicht.reduce((a, b) => a + b, 0);
  const grenzen = [0];
  for (const g of gewicht) grenzen.push(grenzen.at(-1)! + (g / summe) * sekunden);
  const zeitVon = (jahr: number) => {
    const j = Math.min(Math.max(jahr - von, 0), n);
    const i = Math.min(Math.floor(j), n - 1);
    return VORSPANN + grenzen[i]! + (j - i) * (grenzen[i + 1]! - grenzen[i]!);
  };
  const jahrBei = (zeit: number) => {
    const i = grenzen.findIndex((g) => g > zeit - VORSPANN);
    return i < 0 ? bis : von + Math.max(0, i - 1);
  };
  return { zeitVon, jahrBei };
}

/** Der ganze Film im Voraus: Was zu sehen ist, hängt danach nur noch vom Zeitpunkt ab, so lässt sich frei vor- und zurückspringen. */
export function berechneFilm(baum: Stammbaum, heldId: string, heuer = new Date().getFullYear()): Film {
  const laeufe = new Map(lebenslaeufe(baum, heuer).map((l) => [l.person.id, l]));
  const geboren = geburten(baum, new Map([...laeufe].map(([id, l]) => [id, l.von])), heuer);
  const alleJahre = [...geboren.values()].map((g) => g.jahr);
  const von = Math.floor(Math.min(...alleJahre));
  const bis = Math.max(heuer, Math.floor(Math.max(...alleJahre)));
  const jahreszeit = Math.min(95, 18 + alleJahre.length * 0.3);
  const { zeitVon, jahrBei } = zeitplan(alleJahre, von, bis, jahreszeit);
  const weg = VORSPANN + jahreszeit + 2.5;

  const ahnen = generationenZurueck(baum, heldId);
  const generationen = Math.max(...ahnen.values());
  const portraet = weg + (generationen ? 2 + Math.min(10, generationen * 1.2) : 1);
  const schluss = portraet + PORTRAET;

  const { kaesten, rahmen } = berechneGesamtbild(baum, heldId);
  const breite = Math.max(rahmen.breite - KLEINER_KASTEN.breite, 1);
  const punkte = new Map<string, Filmpunkt>();
  for (const k of kaesten) {
    const person = baum.personen[k.personId]!;
    const { jahr, ungefaehr } = geboren.get(person.id)!;
    const zeit = zeitVon(jahr);
    punkte.set(person.id, {
      person,
      x: kaesten.length > 1 ? (k.x - rahmen.x - KLEINER_KASTEN.breite / 2) / breite : 0.5,
      y: (zeit - VORSPANN) / jahreszeit,
      zeit,
      ungefaehr,
      verblasst: verblassen(person, jahr),
      ahn: ahnen.get(person.id),
    });
  }

  function verblassen(person: Person, jahr: number): [number, number] | undefined {
    if (person.lebt) return undefined;
    const tod = ereignis(person, "tod")?.datum;
    if (tod?.von && tod.art !== "freitext") {
      const t = Math.max(zeitVon(tod.von.j + 1), zeitVon(jahr));
      return [t, t + 1.5];
    }
    if (lebtVielleicht(person, heuer) && heuer - jahr <= HOECHSTALTER) return undefined;
    return [zeitVon(Math.max(jahr, laeufe.get(person.id)?.bis ?? jahr)), zeitVon(jahr + HOECHSTALTER) + 1.5];
  }

  const linien: Filmlinie[] = [];
  for (const familie of Object.values(baum.familien)) {
    const partner = partnerIds(familie).flatMap((id) => punkte.get(id) ?? []);
    const [a, b] = partner;
    if (!a) continue;
    const ab = Math.max(...partner.map((p) => p.zeit));
    const kinder = familie.kinderIds.flatMap((id) => punkte.get(id) ?? []);
    if (b) {
      const heirat = ereignis(familie, "heirat")?.datum;
      const jahr = heirat && heirat.art !== "freitext" ? heirat.von?.j : undefined;
      // Ohne Heiratsjahr sind die beiden spätestens beim ersten Kind verbunden.
      const zeit = Math.max(ab, jahr !== undefined ? zeitVon(jahr + 0.5) : Math.min(...kinder.map((k) => k.zeit - WACHSEN), weg - 2) - 0.6);
      const ahn = kinder.flatMap((k) => k.ahn ?? []);
      linien.push({ art: "paar", von: a, zu: b, zeit: [zeit, zeit + 0.6], hochzeit: jahr !== undefined, ahn: ahn.length ? Math.min(...ahn) + 1 : undefined });
    }
    const mitte = b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a;
    for (const k of kinder) {
      const start = Math.min(Math.max(ab, k.zeit - WACHSEN), k.zeit - 0.3);
      linien.push({ art: "kind", von: mitte, zu: k, zeit: [start, k.zeit], ahn: k.ahn });
    }
  }

  return {
    punkte: [...punkte.values()].sort((a, b) => a.zeit - b.zeit),
    linien,
    held: punkte.get(heldId)!,
    vorfahren: vorfahrenIds(baum, heldId).size,
    generationen,
    jahre: [von, bis],
    jahrBei,
    zeitVon,
    weg,
    portraet,
    schluss,
    dauer: schluss + SCHLUSS,
  };
}

/** Bei mehreren Wegen zählt der kürzeste. */
function generationenZurueck(baum: Stammbaum, heldId: string): Map<string, number> {
  const weit = new Map([[heldId, 0]]);
  for (const [id, n] of weit) for (const e of elternVon(baum, baum.personen[id]!)) if (!weit.has(e.id)) weit.set(e.id, n + 1);
  return weit;
}

/** Wann im Schlussteil die Vorfahren dieser Generation aufleuchten: die ältesten zuerst. */
export function leuchtetAb({ weg, portraet, generationen }: Pick<Film, "weg" | "portraet" | "generationen">, ahn: number): number {
  return weg + 0.8 + ((generationen - ahn) / Math.max(generationen, 1)) * (portraet - weg - 2);
}

export interface Kamera {
  x: number;
  y: number;
  /** 1 zeigt alles, 2 die Hälfte der Breite und Höhe. */
  zoom: number;
}

const TAKT = 0.1;
const GANZ: Kamera = { x: 0.5, y: 0.5, zoom: 1 };

/** Kamerafahrt in Zehntelsekunden. Sie folgt dort, wo gerade Menschen dazukommen, und gleitet weich nach. */
export function kamerafahrt(film: Film, naechste: number): (zeit: number) => Kamera {
  const ziel = (t: number): Kamera => {
    if (t >= film.schluss) return GANZ;
    if (t >= film.portraet - 2.2) {
      // Die Person steht im oberen Teil, darunter kommt ihr Name.
      const zoom = naechste * 1.6;
      return { x: film.held.x, y: film.held.y - 0.47 / zoom, zoom };
    }
    if (t >= film.weg - 2.5) return GANZ;
    const nah = film.punkte.filter((p) => p.zeit > t - 9 && p.zeit < t + 2.5);
    if (!nah.length) return bild.at(-1) ?? GANZ;
    const mittel = (werte: number[]) => werte.reduce((a, b) => a + b, 0) / werte.length;
    const x = mittel(nah.map((p) => p.x));
    const streuung = Math.sqrt(mittel(nah.map((p) => (p.x - x) ** 2)));
    const zoom = Math.min(naechste, Math.max(1, 1 / (0.16 + 2.8 * streuung)));
    return { x, y: Math.max(0, Math.min(1, (t - VORSPANN) / (film.weg - VORSPANN))) - 0.12 / zoom, zoom };
  };
  const bild: Kamera[] = [];
  let k = ziel(VORSPANN);
  for (let t = 0; t <= film.dauer + TAKT; t += TAKT) {
    const z = ziel(t);
    // Zum Schluss etwas flotter, damit die Fahrt rechtzeitig ankommt.
    const nach = 1 - Math.exp(-TAKT / (t > film.weg ? 0.8 : 1.8));
    k = { x: k.x + (z.x - k.x) * nach, y: k.y + (z.y - k.y) * nach, zoom: k.zoom * (z.zoom / k.zoom) ** nach };
    bild.push(begrenzt(k));
  }
  return (zeit) => {
    const s = Math.min(Math.max(zeit / TAKT, 0), bild.length - 1.001);
    const [a, b, f] = [bild[Math.floor(s)]!, bild[Math.floor(s) + 1]!, s % 1];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, zoom: a.zoom + (b.zoom - a.zoom) * f };
  };
}

/** Nicht über den Rand hinaus ins Leere. */
function begrenzt({ x, y, zoom }: Kamera): Kamera {
  const halb = 0.5 / zoom;
  const in01 = (w: number) => Math.min(1 - halb, Math.max(halb, w));
  return { x: in01(x), y: in01(y), zoom };
}
