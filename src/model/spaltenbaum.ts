import { aktuellePartnerschaft, elternVon, istFruehere, paarart, partnerIds, partnerschaftenVon } from "@/model/abfragen";
import { familieVon, KASTEN, type Knoten, type Linie } from "@/model/baumlayout";
import { elternpaare, endeVersatz, kennzeichne, type Ende } from "@/model/elternlinien";
import type { Geschwisterplan } from "@/model/geschwister";
import { buendle } from "@/model/familienbloecke";
import { verteileSpuren, type Strecke } from "@/model/gesamtlayout";
import { aufsBild, linienzug, type Richtung, type Stelle } from "@/model/richtung";
import { mitPartnern, reiheVonOben, staple, type Paarung, type Punkt, type Stapel } from "@/model/stapel";
import type { Stammbaum } from "@/model/typen";

/** Zwischen Geschwistern und zwischen Vettern. */
const GESCHWISTER = 56;
const FAMILIEN = 84;
/** Zwischen zwei Generationen, so viel wie bei Partnern nebeneinander; dazu je weitere Querlinie. */
const LUECKE = 76;
const SPUR = 16;

/** Eine Linie von einem Elternpaar in `spalte` zu einem Kind. */
interface Kindlinie {
  spalte: Spalte;
  paarung: string;
  eltern: Knoten[];
  kind: Knoten;
  offen: boolean;
}

interface Spalte {
  wer: Knoten[];
  stapel: Stapel<Knoten>;
  paarungen: Paarung<Knoten>[];
  ebene: number;
  x: number;
}

interface Platz {
  stelle: Stelle;
  reihe: number;
  letztes: boolean;
  allein: boolean;
  fuss: Stelle;
}

/** Fertig angeordneter Teil, der nur noch als Ganzes verschoben wird; `links` und `rechts` je Generation. */
interface Block {
  spalte: Spalte;
  spalten: Spalte[];
  links: Map<number, number>;
  rechts: Map<number, number>;
}

/**
 * Der Stammbaum um eine Person mit Partnern übereinander. Wer zu sehen ist, sagt family-chart; Stellen und Linien werden
 * hier neu berechnet, weil family-chart Partner nur nebeneinander kennt.
 */
export function ordneInSpalten(baum: Stammbaum, gast: boolean, richtung: Richtung, mitte: Knoten, istOffen: (id: string) => boolean, plan?: Geschwisterplan) {
  const kindlinien: Kindlinie[] = [];
  const spalteVon = new Map<Knoten, Spalte>();

  const spalte = (reihe: Knoten[], elternzahl: ReadonlyMap<Knoten, number>, paarungen: Paarung<Knoten>[], ebene: number): Spalte => {
    const wer = reiheVonOben(reihe, elternzahl);
    const s: Spalte = { wer, paarungen, ebene, x: 0, stapel: staple(wer, elternzahl, paarungen, KASTEN.breite / 2) };
    wer.forEach((k) => spalteVon.set(k, s));
    return s;
  };
  const alsBlock = (s: Spalte): Block => {
    const halb = KASTEN.breite / 2 + s.stapel.extra;
    return { spalte: s, spalten: [s], links: new Map([[s.ebene, s.x - halb]]), rechts: new Map([[s.ebene, s.x + halb]]) };
  };
  const verschiebe = (b: Block, dx: number) => {
    for (const s of b.spalten) s.x += dx;
    for (const rand of [b.links, b.rechts]) for (const [ebene, x] of rand) rand.set(ebene, x + dx);
  };
  const vereine = (b: Block, dazu: Block) => {
    b.spalten.push(...dazu.spalten);
    for (const [e, x] of dazu.links) b.links.set(e, Math.min(b.links.get(e) ?? Infinity, x));
    for (const [e, x] of dazu.rechts) b.rechts.set(e, Math.max(b.rechts.get(e) ?? -Infinity, x));
  };
  /** Rechts daneben, so nahe wie möglich; Geschwister enger als alle anderen. */
  const reiheAuf = (bloecke: Block[], geschwister: boolean): Block | undefined => {
    const [erster, ...rest] = bloecke;
    if (!erster) return undefined;
    for (const b of rest) {
      let dx = -Infinity;
      for (const [e, x] of b.links) {
        const nachbar = erster.rechts.get(e);
        if (nachbar !== undefined) dx = Math.max(dx, nachbar + (geschwister && e === b.spalte.ebene ? GESCHWISTER : FAMILIEN) - x);
      }
      verschiebe(b, Number.isFinite(dx) ? dx : 0);
      vereine(erster, b);
    }
    return erster;
  };
  const an = (k: Knoten) => spalteVon.get(k)!.stapel.an.get(k)?.rechts ?? 0;
  const ausgang = (s: Spalte, paarung: string) => s.stapel.familien.get(paarung)!.weg.at(-1)![0];
  const mittel = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  const frueher = (a: Knoten, b: Knoten) => {
    const f = familieVon(baum, a.data.id, b.data.id);
    return !!f && istFruehere(baum, f, gast);
  };

  const geschwisterEltern = new Map([...(plan?.neben.values() ?? [])].flatMap(({ links, rechts }) => [...links, ...rechts].map((g) => [g.knoten, Math.max(1, g.paare.length)] as const)));
  const mitGeschwistern = (b: Block, k: Knoten): Block => {
    const { links, rechts } = plan?.neben.get(k) ?? { links: [], rechts: [] };
    const [l, r] = [links, rechts].map((gs) => gs.map((g) => nachUnten(g.knoten, b.spalte.ebene))) as [Block[], Block[]];
    const { spalte: eigene } = b;
    return { ...reiheAuf([...l, b, ...r], true)!, spalte: eigene };
  };

  /** Die Person mit ihren Partnern, darunter die Nachkommen. */
  const nachUnten = (k: Knoten, ebene: number): Block => {
    // Die früheste Partnerschaft zuerst, wie auf der Personenkarte.
    const nachZeit = baum.personen[k.data.id] ? partnerschaftenVon(baum, baum.personen[k.data.id]!) : [];
    const wann = (s: Knoten) => nachZeit.findIndex((f) => partnerIds(f).includes(s.data.id));
    const partner = [...(k.spouses ?? [])].sort((a, b) => wann(a) - wann(b));
    const kinder = (k.children ?? []).map((kind) => ({
      kind,
      familien: elternpaare(baum, baum.personen[kind.data.id]!).filter((f) => partnerIds(f).includes(k.data.id)).map((f) => {
        const mit = partner.findIndex((s) => partnerIds(f).includes(s.data.id));
        return mit < 0 ? { paarung: "allein", eltern: [k] } : { paarung: `mit ${mit}`, eltern: [k, partner[mit]!] };
      }),
    }));
    const hat = (paarung: string) => kinder.some((c) => c.familien.some((f) => f.paarung === paarung));
    const paarungen: Paarung<Knoten>[] = [
      ...partner.map((s, i) => ({ schluessel: `mit ${i}`, wer: [k, s], kinder: hat(`mit ${i}`), frueher: frueher(k, s) })),
      ...(hat("allein") ? [{ schluessel: "allein", wer: [k], kinder: true }] : []),
    ];
    const jetzige = baum.personen[k.data.id] && aktuellePartnerschaft(baum, baum.personen[k.data.id]!, gast);
    const aktuell = partner.find((s) => jetzige && partnerIds(jetzige).includes(s.data.id));
    const elternzahl = k === mitte ? elternsaetze(k).length : (geschwisterEltern.get(k) ?? elternpaareImBild(k));
    const s = spalte(mitPartnern(k, partner, aktuell), new Map(elternzahl ? [[k, elternzahl]] : []), paarungen, ebene);
    for (const { kind, familien } of kinder) {
      for (const { paarung, eltern } of familien) kindlinien.push({ spalte: s, paarung, eltern, kind, offen: istOffen(kind.data.id) });
    }
    const seite = (c: (typeof kinder)[number]) => mittel(c.familien.map((f) => ausgang(s, f.paarung)));
    const geordnet = [...kinder].sort((a, b) => seite(a) - seite(b));
    const kinderbloecke = geordnet.map((c) => nachUnten(c.kind, ebene + 1));
    const darunter = reiheAuf(kinderbloecke, true);
    if (darunter) {
      const mitten = paarungen.filter((p) => p.kinder).map((p) => {
        const xs = geordnet.filter((c) => c.familien.some((f) => f.paarung === p.schluessel)).map((c) => spalteVon.get(c.kind)!.x + an(c.kind));
        return (Math.min(...xs) + Math.max(...xs)) / 2 - ausgang(s, p.schluessel);
      });
      s.x = mittel(mitten);
    }
    const b = alsBlock(s);
    if (darunter) vereine(b, darunter);
    return b;
  };
  /** Wie viele Elternpaare eines Nachkommen in der Spalte darüber stehen. */
  const elternpaareImBild = (k: Knoten) => Math.max(1, elternpaare(baum, baum.personen[k.data.id]!).filter((f) => partnerIds(f).includes(k.parent?.data.id ?? "")).length);

  /** Je Elternpaar, wer davon über `k` steht; leere Felder ergänzen das erste. */
  const elternsaetze = (k: Knoten): Knoten[][] => {
    const person = baum.personen[k.data.id];
    if (!k.parents?.length || !person) return [];
    const zweites = baum.familien[person.weitereElternFamilieId ?? ""];
    const erstes = elternVon(baum, person).map((e) => e.id);
    const imZweiten = (e: Knoten) => !!zweites && partnerIds(zweites).includes(e.data.id);
    return [k.parents.filter((e) => erstes.includes(e.data.id) || !imZweiten(e)), k.parents.filter(imZweiten)].filter((p) => p.length);
  };
  /** Die Eltern von `k` und alle ihre Vorfahren. */
  const nachOben = (k: Knoten, ebene: number): Block | undefined => {
    const saetze = elternsaetze(k);
    if (!saetze.length) return undefined;
    const reihe = [...k.parents!].sort((a, b) => a.x - b.x);
    const paarungen = saetze.map((wer, i): Paarung<Knoten> => ({ schluessel: `eltern ${i}`, wer, kinder: true, frueher: wer.length > 1 && frueher(wer[0]!, wer[1]!) }));
    // Geschwister von `k` hängen am selben Paar, Halbgeschwister an einem Elternteil allein.
    const { links = [], rechts = [] } = plan?.neben.get(k) ?? {};
    const dazu = [...links, ...rechts].flatMap(({ knoten: kind, paare }) => paare.map((eltern) => {
      const satz = saetze.findIndex((wer) => wer.length === eltern.length && wer.every((e) => eltern.includes(e)));
      return { kind, eltern, paarung: satz < 0 ? `halb ${eltern.map((e) => e.data.id).join(" ")}` : `eltern ${satz}` };
    }));
    for (const { paarung, eltern } of dazu) if (!paarungen.some((p) => p.schluessel === paarung)) paarungen.push({ schluessel: paarung, wer: eltern, kinder: true });
    const elternzahl = new Map(reihe.flatMap((e) => (elternsaetze(e).length ? [[e, elternsaetze(e).length] as const] : [])));
    const s = spalte(reihe, elternzahl, paarungen, ebene);
    saetze.forEach((eltern, i) => kindlinien.push({ spalte: s, paarung: `eltern ${i}`, eltern, kind: k, offen: istOffen(k.data.id) || eltern.every((e) => istOffen(e.data.id)) }));
    for (const { paarung, eltern, kind } of dazu) kindlinien.push({ spalte: s, paarung, eltern, kind, offen: istOffen(kind.data.id) || eltern.every((e) => istOffen(e.data.id)) });
    const mitEltern = s.wer.filter((e) => elternzahl.has(e)).sort((a, b) => an(a) - an(b));
    const bloecke = mitEltern.map((e) => nachOben(e, ebene - 1)!);
    const darueber = reiheAuf(bloecke, false);
    if (darueber) s.x = mittel(bloecke.map((b, i) => b.spalte.x + mitteDerAusgaenge(b.spalte) - an(mitEltern[i]!)));
    const b = [...reihe].reduce(mitGeschwistern, alsBlock(s));
    if (darueber) vereine(b, darueber);
    return b;
  };
  const mitteDerAusgaenge = (s: Spalte) => mittel(s.paarungen.filter((p) => p.schluessel.startsWith("eltern")).map((p) => ausgang(s, p.schluessel)));

  const unten = nachUnten(mitte, 0);
  const mittlere = unten.spalte;
  const oben = nachOben(mitte, -1);
  if (oben) {
    verschiebe(oben, mittlere.x + an(mitte) - (oben.spalte.x + mitteDerAusgaenge(oben.spalte)));
    vereine(unten, oben);
  }
  const alleSpalten = mitGeschwistern(unten, mitte).spalten;

  // Zwei Linien zum selben Kind enden nebeneinander; auch wenn nur eine im Bild ist, gehört der Platz daneben der anderen.
  const familienX = (l: Kindlinie) => l.spalte.x + ausgang(l.spalte, l.paarung);
  const enden = new Map<Kindlinie, { ende: Ende; x: number }>();
  for (const kind of new Set(kindlinien.map((l) => l.kind))) {
    const linien = kindlinien.filter((l) => l.kind === kind);
    const s = spalteVon.get(kind)!;
    const neben = s.stapel.an.get(kind);
    const person = baum.personen[kind.data.id]!;
    const zwei = linien.length > 1 || elternpaare(baum, person).length > 1;
    [...linien].sort((a, b) => familienX(a) - familienX(b)).forEach((l, i) => {
      const ende: Ende = !zwei ? 0 : linien.length > 1 ? (i ? 1 : -1) : familienX(l) > s.x ? 1 : -1;
      const x = s.x + (neben ? (ende < 0 ? (neben.links ?? neben.rechts) : neben.rechts) : ende * endeVersatz(richtung));
      enden.set(l, { ende, x });
    });
  }

  // Je Generation: wie tief die längste Spalte ist und auf welchen Höhen die Querlinien darunter laufen.
  const ebenen = [...new Set(alleSpalten.map((s) => s.ebene))].sort((a, b) => a - b);
  /** Höhe der Querlinie je Elternpaar. */
  const knicke = new Map<string, number>();
  const tiefen = new Map<number, number>();
  let tief = 0;
  for (const ebene of ebenen) {
    tiefen.set(ebene, tief);
    const hier = alleSpalten.filter((s) => s.ebene === ebene);
    const strecken = hier.flatMap((s) => s.paarungen.flatMap((p): Strecke[] => {
      const linien = kindlinien.filter((l) => l.spalte === s && l.paarung === p.schluessel);
      if (!linien.length) return [];
      const familieId = `${alleSpalten.indexOf(s)} ${p.schluessel}`;
      return [{ familieId, spur: 0, ...buendle(s.x + ausgang(s, p.schluessel), linien.map((l) => enden.get(l)!.x)) }];
    }));
    const spuren = Math.max(1, verteileSpuren(strecken));
    tief += (Math.max(...hier.map((s) => s.stapel.tiefe)) + 1) * KASTEN.hoehe + LUECKE + (spuren - 1) * SPUR;
    for (const { familieId, spur } of strecken) knicke.set(familieId, tief - KASTEN.hoehe / 2 - LUECKE / 2 - (spuren - 1 - spur) * SPUR);
  }

  const stelle = (s: Spalte, [quer, lage]: Punkt): Stelle => [s.x + quer, tiefen.get(s.ebene)! + lage * KASTEN.hoehe];
  const plaetze = new Map<Knoten, Platz>();
  for (const s of alleSpalten) {
    s.wer.forEach((k, reihe) => plaetze.set(k, {
      stelle: stelle(s, [0, s.stapel.lagen.get(k)!]),
      reihe,
      letztes: reihe === s.wer.length - 1,
      allein: s.wer.length === 1,
      fuss: stelle(s, [0, s.stapel.tiefe]),
    }));
  }

  const { links = [], rechts = [] } = plan?.neben.get(mitte) ?? {};
  const ohneEltern = [...links, ...rechts].filter((g) => !g.paare.length);
  const linien = (schluessel: (k: Knoten) => string): Linie[] => {
    const alle: Linie[] = [];
    for (const s of alleSpalten) {
      for (const p of s.paarungen) {
        const [a, b] = p.wer;
        if (!a || !b) continue;
        const familie = familieVon(baum, a.data.id, b.data.id);
        const art = istOffen(a.data.id) || istOffen(b.data.id) ? "offen" : familie ? paarart(baum, familie, gast) : "paar";
        const { klammer, zeichen, weg, einfach } = s.stapel.familien.get(p.schluessel)!;
        const pfad = klammer ?? p.wer.map((k): Punkt => [0, s.stapel.lagen.get(k)!]);
        alle.push({
          schluessel: `paar_${schluessel(a)}_${schluessel(b)}`,
          pfad: linienzug(richtung, pfad.map((q) => stelle(s, q))),
          art,
          ...(einfach && { einfach }),
          ...(familie && zeichen && art !== "offen" && art !== "paar" && {
            zeichen: { ...aufsBild(richtung, stelle(s, zeichen)), familieId: familie.id, fuss: aufsBild(richtung, stelle(s, [weg.at(-1)?.[0] ?? zeichen[0], s.stapel.tiefe])) },
          }),
        });
      }
    }
    // Von den Eltern ist niemand bekannt: Eine Klammer zeigt, dass sie zusammengehören.
    for (const { knoten: g } of ohneEltern) {
      const [von, bis] = [mitte, g].map((k) => stelle(spalteVon.get(k)!, [0, spalteVon.get(k)!.stapel.lagen.get(k)!])) as [Stelle, Stelle];
      const knick = tiefen.get(0)! - KASTEN.hoehe / 2 - LUECKE / 2;
      alle.push({ schluessel: `kind_${schluessel(g)}`, pfad: linienzug(richtung, [von, [von[0], knick], [bis[0], knick], bis]), art: istOffen(g.data.id) ? "offen" : "kind" });
    }
    for (const l of kindlinien) {
      const { ende, x } = enden.get(l)!;
      const s = spalteVon.get(l.kind)!;
      const lage = s.stapel.lagen.get(l.kind)!;
      const knick = knicke.get(`${alleSpalten.indexOf(l.spalte)} ${l.paarung}`)!;
      const [mitteX, y] = stelle(s, [0, lage]);
      const oberste = tiefen.get(s.ebene)!;
      alle.push({
        schluessel: `kind_${schluessel(l.kind)}_${l.paarung}`,
        pfad: linienzug(richtung, [...l.spalte.stapel.familien.get(l.paarung)!.weg.map((q) => stelle(l.spalte, q)), [familienX(l), knick], [x, knick], [x, y], ...(lage ? [[mitteX, y] as Stelle] : [])]),
        art: l.offen ? "offen" : "kind",
        ...(!l.offen && kennzeichne(richtung, KASTEN, [lage ? x : mitteX, oberste], lage ? 0 : ende, baum.personen[l.kind.data.id]!, l.eltern.flatMap((e) => baum.personen[e.data.id] ?? []))),
      });
    }
    return alle;
  };
  return { plaetze, linien };
}
