import { familienVon, paarart, partnerIds } from "@/model/abfragen";
import type { Baumbild, Kasten, Linie } from "@/model/baumlayout";
import { aufsBild, istLiegend, linienzug, rahmenUm, type Richtung, type Stelle } from "@/model/richtung";
import type { Familie, Stammbaum } from "@/model/typen";

export const KLEINER_KASTEN = { breite: 192, hoehe: 122 };
// Neben dem Zeichen muss die Linie noch zu erkennen sein: doppelt, gestrichelt oder gepunktet.
const PAAR_LUECKE = 56;
const LUECKE = 36;
const TEIL_LUECKE = 200;
/** Freiraum über und unter den Querlinien zwischen zwei Generationen. */
const LINIEN_RAND = 26;
const SPUR = 12;

/** Personen, die über Partnerschaften zusammengehören, stehen immer nebeneinander in einer Generation. */
interface Gruppe {
  personen: string[];
  eltern: Verbindung[];
  kinder: Verbindung[];
  ebene: number;
  /** Linker Rand. */
  x: number;
  breite: number;
}

/** Eine Familie als Verbindung zwischen der Gruppe der Eltern und der Gruppe eines Kindes. */
interface Verbindung {
  familie: Familie;
  von: Gruppe;
  zu: Gruppe;
  kind: string;
}

const SCHRITT = KLEINER_KASTEN.breite + PAAR_LUECKE;
const LIEGEND = (KLEINER_KASTEN.hoehe + 48) / SCHRITT;

/**
 * Zeichnet alle Personen auf einmal, nach Generationen geordnet. Vorgehen wie bei geschichteten Graphen üblich:
 * Ebenen vergeben, je Ebene so ordnen, dass sich wenig kreuzt, dann waagrecht ausrichten.
 */
export function berechneGesamtbild(baum: Stammbaum, mitteId?: string, gast = false, richtung: Richtung = "runter"): Baumbild {
  const gruppen = bildeGruppen(baum);
  const teile = zusammenhaengende(gruppen).sort((a, b) => zaehle(b) - zaehle(a));
  const kaesten: Kasten[] = [];
  const linien: Linie[] = [];
  let links = 0;
  for (const teil of teile) {
    vergibEbenen(teil);
    const ebenen = ordne(teil);
    richteAus(ebenen);
    const linkerRand = Math.min(...teil.map((g) => g.x));
    for (const g of teil) g.x += links - linkerRand;
    links = Math.max(...teil.map((g) => g.x + g.breite)) + TEIL_LUECKE;
    zeichne(baum, gast, richtung, ebenen, kaesten, linien);
  }
  const mitte = kaesten.find((k) => k.personId === mitteId) ?? kaesten[0] ?? { x: 0, y: 0 };
  return { kaesten, linien, mitte: { x: mitte.x, y: mitte.y }, rahmen: rahmenUm(kaesten, KLEINER_KASTEN) };
}

const zaehle = (teil: Gruppe[]) => teil.reduce((n, g) => n + g.personen.length, 0);

function bildeGruppen(baum: Stammbaum): Gruppe[] {
  const gruppeVon = new Map<string, Gruppe>();
  const gruppen: Gruppe[] = [];
  for (const start of Object.keys(baum.personen)) {
    if (gruppeVon.has(start)) continue;
    const personen = partnerkette(baum, start);
    const gruppe: Gruppe = {
      personen,
      eltern: [],
      kinder: [],
      ebene: 0,
      x: 0,
      breite: personen.length * SCHRITT - PAAR_LUECKE,
    };
    gruppen.push(gruppe);
    for (const id of personen) gruppeVon.set(id, gruppe);
  }
  for (const familie of Object.values(baum.familien)) {
    const von = gruppeVon.get(partnerIds(familie).find((id) => gruppeVon.has(id)) ?? "");
    if (!von) continue;
    for (const kind of familie.kinderIds) {
      const zu = gruppeVon.get(kind);
      // Stünden Elternteil und Kind in derselben Gruppe (Heirat mit einem Stiefkind), gäbe es keine Generation dazwischen.
      if (!zu || zu === von) continue;
      const v = { familie, von, zu, kind };
      von.kinder.push(v);
      zu.eltern.push(v);
    }
  }
  return gruppen;
}

/** Reiht Partner so, dass möglichst jeder neben seinen Partnern steht; bei zwei Ehen die Person in der Mitte. */
function partnerkette(baum: Stammbaum, start: string): string[] {
  const partner = (id: string) => [
    ...new Set(
      familienVon(baum, baum.personen[id]!)
        .flatMap(partnerIds)
        .filter((p) => p !== id && p in baum.personen),
    ),
  ];
  const alle = new Set([start]);
  for (const id of alle) partner(id).forEach((p) => alle.add(p));
  // An einem Ende beginnen: bei jemandem mit nur einem Partner.
  const ende = [...alle].find((id) => partner(id).length === 1) ?? start;
  const reihe: string[] = [];
  const gehe = (id: string) => {
    if (reihe.includes(id)) return;
    reihe.push(id);
    partner(id).sort((a, b) => partner(a).length - partner(b).length).forEach(gehe);
  };
  gehe(ende);
  return reihe;
}

function zusammenhaengende(gruppen: Gruppe[]): Gruppe[][] {
  const gesehen = new Set<Gruppe>();
  return gruppen.flatMap((start) => {
    if (gesehen.has(start)) return [];
    const teil = new Set([start]);
    for (const g of teil) {
      g.kinder.forEach((v) => teil.add(v.zu));
      g.eltern.forEach((v) => teil.add(v.von));
    }
    teil.forEach((g) => gesehen.add(g));
    return [[...teil]];
  });
}

function vergibEbenen(teil: Gruppe[]) {
  // Vom am besten verknüpften Paar aus: So stimmen die Generationen dort, wo die meisten Personen sind.
  const start = teil.reduce((a, b) => (b.kinder.length + b.eltern.length > a.kinder.length + a.eltern.length ? b : a));
  const gesehen = new Set([start]);
  start.ebene = 0;
  for (const g of gesehen) {
    const setze = (n: Gruppe, ebene: number) => {
      if (gesehen.has(n)) return;
      n.ebene = ebene;
      gesehen.add(n);
    };
    g.kinder.forEach((v) => setze(v.zu, g.ebene + 1));
    g.eltern.forEach((v) => setze(v.von, g.ebene - 1));
  }
  // Heiraten zwischen Generationen: Kinder stehen trotzdem immer unter ihren Eltern. Die Grenze schützt vor
  // Kreisen in fehlerhaften Daten.
  for (let runde = 0; runde < teil.length; runde++) {
    let ruhig = true;
    for (const g of teil) {
      for (const v of g.eltern) {
        if (g.ebene > v.von.ebene) continue;
        g.ebene = v.von.ebene + 1;
        ruhig = false;
      }
    }
    if (ruhig) break;
  }
  for (const g of teil) {
    if (!g.eltern.length && g.kinder.length) g.ebene = Math.min(...g.kinder.map((v) => v.zu.ebene)) - 1;
  }
  const oberste = Math.min(...teil.map((g) => g.ebene));
  for (const g of teil) g.ebene -= oberste;
}

const personX = (g: Gruppe, id: string) => g.x + g.personen.indexOf(id) * SCHRITT + KLEINER_KASTEN.breite / 2;

/** Punkt, von dem die Linie zu den Kindern ausgeht: zwischen den Partnern, sonst unter der einzelnen Person. */
function familienX(g: Gruppe, familie: Familie): number {
  const stellen = partnerIds(familie).filter((id) => g.personen.includes(id)).map((id) => personX(g, id));
  return stellen.reduce((a, b) => a + b, 0) / stellen.length;
}

const mittel = (werte: number[]) => werte.reduce((a, b) => a + b, 0) / werte.length;

function ordne(teil: Gruppe[]): Gruppe[][] {
  const ebenen: Gruppe[][] = Array.from({ length: Math.max(...teil.map((g) => g.ebene)) + 1 }, () => []);
  // Entlang der Verwandtschaft einreihen: Geschwister und ihre Nachkommen bleiben so von Anfang an beisammen.
  const gesehen = new Set<Gruppe>();
  const reiheEin = (g: Gruppe) => {
    if (gesehen.has(g)) return;
    gesehen.add(g);
    ebenen[g.ebene]!.push(g);
    g.kinder.forEach((v) => reiheEin(v.zu));
    g.eltern.forEach((v) => reiheEin(v.von));
  };
  [...teil].sort((a, b) => a.ebene - b.ebene).forEach(reiheEin);

  packe(ebenen);
  let beste = ebenen.map((e) => [...e]);
  let wenigste = kreuzungen(teil);
  for (let runde = 0; runde < 40 && wenigste > 0; runde++) {
    const abwaerts = runde % 2 === 0;
    for (const ebene of abwaerts ? ebenen : [...ebenen].reverse()) {
      const ziel = new Map(ebene.map((g) => [g, wunsch(g, abwaerts ? "eltern" : "kinder") ?? g.x]));
      ebene.sort((a, b) => ziel.get(a)! - ziel.get(b)!);
      packe([ebene]);
    }
    richteAus(ebenen, 4);
    teil.forEach(dreheUm);
    const jetzt = kreuzungen(teil);
    if (jetzt < wenigste) {
      wenigste = jetzt;
      beste = ebenen.map((e) => [...e]);
    }
  }
  packe(beste);
  return beste;
}

/** Wo der linke Rand läge, wenn die Gruppe genau unter ihren Eltern bzw. über ihren Kindern stünde. */
function wunsch(g: Gruppe, seite: "eltern" | "kinder"): number | undefined {
  const werte =
    seite === "eltern"
      ? g.eltern.map((v) => familienX(v.von, v.familie) - (personX(g, v.kind) - g.x))
      : g.kinder.map((v) => personX(v.zu, v.kind) - (familienX(g, v.familie) - g.x));
  return werte.length ? mittel(werte) : undefined;
}

/** Tauscht die Partner, wenn sich dadurch die Linien zu ihren Eltern nicht mehr kreuzen. */
function dreheUm(g: Gruppe) {
  if (g.personen.length < 2 || !g.eltern.length) return;
  const abweichung = () => g.eltern.reduce((s, v) => s + Math.abs(familienX(v.von, v.familie) - personX(g, v.kind)), 0);
  const vorher = abweichung();
  g.personen.reverse();
  if (abweichung() >= vorher) g.personen.reverse();
}

function packe(ebenen: Gruppe[][]) {
  for (const ebene of ebenen) {
    let x = 0;
    for (const g of ebene) {
      g.x = x;
      x += g.breite + LUECKE;
    }
  }
}

function kreuzungen(teil: Gruppe[]): number {
  const jeEbene = new Map<number, [number, number][]>();
  for (const g of teil) {
    for (const v of g.kinder) {
      const strecken = jeEbene.get(g.ebene) ?? [];
      strecken.push([familienX(g, v.familie), personX(v.zu, v.kind)]);
      jeEbene.set(g.ebene, strecken);
    }
  }
  let zahl = 0;
  for (const strecken of jeEbene.values()) {
    for (const [i, [a, b]] of strecken.entries()) {
      for (const [c, d] of strecken.slice(i + 1)) if ((a - c) * (b - d) < 0) zahl++;
    }
  }
  return zahl;
}

/** Rückt jede Ebene bei fester Reihenfolge möglichst nahe an Eltern und Kinder heran. */
function richteAus(ebenen: Gruppe[][], runden = 40) {
  for (let runde = 0; runde < runden; runde++) {
    const abwaerts = runde % 2 === 0;
    for (const ebene of abwaerts ? ebenen : [...ebenen].reverse()) {
      const ziele = ebene.map((g) => {
        const werte = [wunsch(g, "eltern"), wunsch(g, "kinder")].filter((w) => w !== undefined);
        return werte.length ? mittel(werte) : g.x;
      });
      verteile(ebene, ziele);
    }
  }
}

/** Kleinste Verschiebung gegenüber den Zielen, ohne dass sich etwas überdeckt (isotone Regression). */
function verteile(ebene: Gruppe[], ziele: number[]) {
  const bloecke: { summe: number; zahl: number }[] = [];
  let versatz = 0;
  const versaetze = ebene.map((g) => {
    const v = versatz;
    versatz += g.breite + LUECKE;
    return v;
  });
  ziele.forEach((z, i) => {
    bloecke.push({ summe: z - versaetze[i]!, zahl: 1 });
    while (bloecke.length > 1) {
      const b = bloecke.at(-1)!;
      const a = bloecke.at(-2)!;
      if (a.summe / a.zahl <= b.summe / b.zahl) break;
      bloecke.splice(-2, 2, { summe: a.summe + b.summe, zahl: a.zahl + b.zahl });
    }
  });
  let i = 0;
  for (const { summe, zahl } of bloecke) {
    for (let n = 0; n < zahl; n++, i++) ebene[i]!.x = summe / zahl + versaetze[i]!;
  }
}

function zeichne(baum: Stammbaum, gast: boolean, richtung: Richtung, ebenen: Gruppe[][], kaesten: Kasten[], linien: Linie[]) {
  const liegend = istLiegend(richtung);
  const kastentiefe = liegend ? KLEINER_KASTEN.breite : KLEINER_KASTEN.hoehe;
  // Gerechnet wird immer mit breiten Kästchen; liegend stehen sie übereinander und brauchen weniger Platz.
  const maszstab = liegend ? LIEGEND : 1;
  const stelle = (quer: number, tief: number): Stelle => [quer * maszstab, tief];
  let y = 0;
  const yVon: number[] = [];
  const spurVon = new Map<string, number>();
  ebenen.forEach((ebene, nr) => {
    yVon[nr] = y;
    // Jede Familie bekommt eine eigene Höhe für ihre Querlinie, sonst sähen fremde Kinder wie Geschwister aus.
    const belegt: number[] = [];
    const strecken = ebene.flatMap((g) =>
      [...new Set(g.kinder.map((v) => v.familie))].map((familie) => {
        const stellen = [familienX(g, familie), ...g.kinder.filter((v) => v.familie === familie).map((v) => personX(v.zu, v.kind))];
        return { id: familie.id, von: Math.min(...stellen), bis: Math.max(...stellen) };
      }),
    );
    for (const s of strecken.sort((a, b) => a.von - b.von)) {
      let spur = belegt.findIndex((bis) => bis + SPUR < s.von);
      if (spur < 0) spur = belegt.length;
      belegt[spur] = s.bis;
      spurVon.set(s.id, spur);
    }
    y += kastentiefe + 2 * LINIEN_RAND + Math.max(0, belegt.length - 1) * SPUR;
  });

  ebenen.forEach((ebene, nr) => {
    for (const g of ebene) {
      for (const id of g.personen) {
        kaesten.push({ schluessel: id, personId: id, ...aufsBild(richtung, stelle(personX(g, id), yVon[nr]!)), mehr: false });
      }
      const familien = new Set(g.personen.flatMap((id) => familienVon(baum, baum.personen[id]!)));
      for (const f of familien) {
        const [a, b] = partnerIds(f).filter((id) => g.personen.includes(id));
        if (!a || !b) continue;
        const art = paarart(baum, f, gast);
        // Neben dem, der nur diese eine Ehe hat; beim anderen wäre unklar, welche gemeint ist.
        const [innen, aussen] =
          baum.personen[a]!.familienIds.length < baum.personen[b]!.familienIds.length ? [b, a] : [a, b];
        const x = personX(g, aussen) + (Math.sign(personX(g, innen) - personX(g, aussen)) * SCHRITT) / 2;
        linien.push({
          schluessel: `paar_${f.id}`,
          pfad: linienzug(richtung, [stelle(personX(g, a), yVon[nr]!), stelle(personX(g, b), yVon[nr]!)]),
          art,
          ...(art !== "paar" && { zeichen: { ...aufsBild(richtung, stelle(x, yVon[nr]!)), familieId: f.id } }),
        });
      }
      for (const v of g.kinder) {
        const knick = yVon[nr]! + kastentiefe / 2 + LINIEN_RAND + spurVon.get(v.familie.id)! * SPUR;
        linien.push({
          schluessel: `kind_${v.familie.id}_${v.kind}`,
          pfad: linienzug(richtung, [
            stelle(familienX(g, v.familie), yVon[nr]!),
            stelle(familienX(g, v.familie), knick),
            stelle(personX(v.zu, v.kind), knick),
            stelle(personX(v.zu, v.kind), yVon[v.zu.ebene]!),
          ]),
          art: "kind",
        });
      }
    }
  });
}
