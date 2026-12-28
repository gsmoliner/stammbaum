import type { Stapel } from "@/model/stapel";
import type { Familie } from "@/model/typen";

/** Personen, die über Partnerschaften zusammengehören, stehen immer beisammen in einer Generation. */
export interface Gruppe {
  /** Von links nach rechts, mit `stapel` von den Vorfahren weg. */
  personen: string[];
  eltern: Verbindung[];
  kinder: Verbindung[];
  ebene: number;
  /** Linker Rand. */
  x: number;
  breite: number;
  /** Nur nach Familien getrennt: Hier steht jemand bei den Eltern, der beim Partner noch einmal vorkommt. */
  zweite?: true;
  /** Partner übereinander. `gespiegelt`: Was links an der Spalte vorbeiläuft, läuft rechts und umgekehrt. */
  stapel?: Stapel<string>;
  gespiegelt?: boolean;
}

/** Eine Familie als Verbindung zwischen der Gruppe der Eltern und der Gruppe eines Kindes. */
export interface Verbindung {
  familie: Familie;
  /** Wer von den Eltern in der Gruppe steht. */
  paar: string[];
  von: Gruppe;
  zu: Gruppe;
  kind: string;
}

export const BREITE = 192;
/** Von Mitte zu Mitte zweier Partner; in der Lücke muss die Linie neben dem Zeichen noch zu erkennen sein. */
export const SCHRITT = BREITE + 56;
/** Zwischen Geschwistern, so viel wie zwischen Partnern, damit gleich viele genau untereinander stehen; zwischen Familien deutlich mehr. */
const GESCHWISTER = SCHRITT - BREITE;
const FAMILIEN = 112;
/** Halber Platz für eine Linie, die an einer Generation vorbeiführt. */
const DURCHGANG = 8;
/** So viel länger darf eine Querlinie werden, um eine Kreuzung zu vermeiden. */
const LAENGE_JE_KREUZUNG = 6000;
/** Weit draußen: Wo der Rest des Stammbaums steht, ist beim Anordnen eines Blocks noch offen. */
const FERN = 1e7;

type Seite = -1 | 1;

export const gruppenbreite = (personen: number) => personen * SCHRITT - (SCHRITT - BREITE);

/** Wo die Linie von den Eltern ankommt. */
function personIn(g: Gruppe, x: number, gedreht: boolean, id: string): number {
  if (g.stapel) return x + g.breite / 2 + (gedreht ? -1 : 1) * (g.stapel.an.get(id)?.rechts ?? 0);
  const nr = g.personen.indexOf(id);
  return x + (gedreht ? g.personen.length - 1 - nr : nr) * SCHRITT + BREITE / 2;
}

/** Von hier gehen die Linien zu den Kindern aus: zwischen den Partnern, sonst unter der einzelnen Person. */
export const paarIn = (g: Gruppe, x: number, gedreht: boolean, { paar, familie }: Pick<Verbindung, "paar" | "familie">) =>
  g.stapel
    ? x + g.breite / 2 + (gedreht ? -1 : 1) * (g.stapel.familien.get(familie.id)?.weg.at(-1)?.[0] ?? 0)
    : paar.reduce((s, id) => s + personIn(g, x, gedreht, id), 0) / paar.length;

// --- Kreuzungen zwischen zwei Generationen ---

/** Die Linien einer Familie: oben gehen sie von einer Stelle aus, unten kommen sie bei den Kindern an. */
export interface Buendel {
  oben: number;
  unten: number[];
  /** So weit reicht die Querlinie. */
  von: number;
  bis: number;
}

export function buendle(oben: number, unten: number[]): Buendel {
  let [von, bis] = [oben, oben];
  for (const x of unten) {
    if (x < von) von = x;
    if (x > bis) bis = x;
  }
  return { oben, unten, von, bis };
}

/** Näher beisammen sähen zwei Linien wie eine aus. */
const ZU_NAHE = 8;

/**
 * Wie oft sich die Linien zweier Familien kreuzen, wenn die Querlinie von `a` über der von `b` liegt. Laufen sie
 * aufeinander, zählt das viel mehr: Dann ist nicht mehr zu erkennen, wer wohin gehört. `dx` verschiebt `b`.
 */
export function kreuzungenWenn(a: Buendel, b: Buendel, dx = 0): number {
  const oben = b.oben + dx;
  let zahl = oben > a.von && oben < a.bis ? 1 : 0;
  for (const x of a.unten) {
    if (x > b.von + dx && x < b.bis + dx) zahl++;
    if (Math.abs(x - oben) < ZU_NAHE) zahl += 5;
  }
  return zahl;
}

/** Bei der günstigeren Höhe der beiden Querlinien. */
export function kreuzungen(a: Buendel, b: Buendel, dx = 0): number {
  if (a.bis < b.von + dx - ZU_NAHE || b.bis + dx < a.von - ZU_NAHE) return 0;
  return Math.min(kreuzungenWenn(a, b, dx), kreuzungenWenn(b, a, -dx));
}

// --- Blöcke ---

/** Je Generation, wie weit ein Block auf einer Seite reicht; unendlich, wo er nichts hat. */
type Rand = number[];

/** Fertig angeordneter Teil des Stammbaums, der nur noch als Ganzes verschoben wird. */
interface Block {
  teile: { block: Block; dx: number }[];
  gruppe: Gruppe;
  x: number;
  gedreht: boolean;
  links: Rand;
  rechts: Rand;
  /** Je Generation die Linien zur nächsten, ohne die offenen. */
  buendel: Map<number, Buendel[]>;
  /** Die Familie, über die der Rest darunter hängt; ihre Linie dorthin fehlt noch. */
  offen?: Buendel;
  /** Oberste Generation im Block. */
  oberste: number;
  /** Was feststeht, egal, wohin der Block kommt. */
  fest: number;
  /** Mit dem, was von der Lage des Rests abhängt; danach wird ausgewählt. */
  kosten: number;
  /** Welche Verbindungen aus Kreisen beim Anordnen dabei waren und welche nicht; sonst gilt der Block nicht. */
  annahmen: Map<Verbindung, boolean>;
}

/** Ein Block, der auf mehreren Seiten stehen kann: Kinder, deren Partner selbst Eltern haben, und die Eltern eines Partners. */
interface Anbau {
  verbindung: Verbindung;
  hinauf: boolean;
  /** Bei Kindern auch 0: an ihrer Stelle in der Geschwisterreihe. */
  seite: Seite | 0;
  /** Auf welche Seite im Block selbst kommt, was hinaufreicht. */
  innen: Seite;
}

interface Plan {
  anbauten: Anbau[];
  gedreht: boolean;
}

/**
 * Baut den Stammbaum aus Blöcken auf: Jede Familie wird für sich angeordnet und dann als Ganzes neben die anderen
 * gestellt, so bleiben Geschwister samt ihren Kindern beisammen. Wo die Eltern eines Partners stehen, wird
 * durchprobiert; genommen wird, was wenig Kreuzungen und kurze Linien ergibt.
 */
export class Baumeister {
  private readonly fertig = new Map<string, Block[]>();
  private readonly plaene = new Map<string, Plan>();
  private readonly nummer = new Map<Gruppe, number>();
  private readonly aufKreis: ReadonlySet<Verbindung>;
  private readonly ebenen: number;
  private ohne: ReadonlySet<Verbindung> = new Set();

  /** `aufKreis`: Verbindungen, von denen welche weggelassen werden, weil sich Verwandtschaft im Kreis schließt. */
  constructor(teil: Gruppe[], aufKreis: ReadonlySet<Verbindung>) {
    this.aufKreis = aufKreis;
    this.ebenen = Math.max(...teil.map((g) => g.ebene)) + 1;
    teil.forEach((g, i) => this.nummer.set(g, i));
  }

  /**
   * Ordnet alles an, was an `wurzel` hängt. `ohne` darf keinen Kreis übrig lassen; diese Linien zählen in `kosten`
   * trotzdem mit. Erst `uebernimm` setzt `x` und die Reihenfolge der Partner in den Gruppen.
   */
  ordne(wurzel: Gruppe, ohne: ReadonlySet<Verbindung>): { kosten: number; uebernimm: () => void } {
    this.ohne = ohne;
    const ganzer = this.baue(wurzel, undefined, 1);
    const lage = new Map<Gruppe, { x: number; gedreht: boolean }>();
    const reihe = [{ block: ganzer, dx: 0 }];
    if (ohne.size) for (const { block, dx } of reihe) {
      lage.set(block.gruppe, { x: block.x + dx, gedreht: block.gedreht });
      for (const t of block.teile) reihe.push({ block: t.block, dx: dx + t.dx });
    }
    let kosten = ganzer.kosten;
    const extra: { ebene: number; buendel: Buendel }[] = [];
    for (const v of ohne) {
      const [a, b] = [lage.get(v.von)!, lage.get(v.zu)!];
      const unten = personIn(v.zu, b.x, b.gedreht, v.kind);
      extra.push({ ebene: v.von.ebene, buendel: buendle(paarIn(v.von, a.x, a.gedreht, v), [unten]) });
      for (let n = v.von.ebene + 1; n < v.zu.ebene; n++) extra.push({ ebene: n, buendel: buendle(unten, [unten]) });
    }
    extra.forEach(({ ebene, buendel }, i) => {
      kosten += (buendel.bis - buendel.von) / LAENGE_JE_KREUZUNG;
      for (const b of ganzer.buendel.get(ebene) ?? []) if (b.oben !== buendel.oben) kosten += kreuzungen(buendel, b);
      for (const e of extra.slice(i + 1)) if (e.ebene === ebene) kosten += kreuzungen(buendel, e.buendel);
    });
    const uebernimm = () => {
      const offen = [{ block: ganzer, dx: 0 }];
      for (const { block, dx } of offen) {
        block.gruppe.x = block.x + dx;
        if (block.gruppe.stapel) block.gruppe.gespiegelt = block.gedreht;
        else if (block.gedreht) block.gruppe.personen.reverse();
        for (const t of block.teile) offen.push({ block: t.block, dx: dx + t.dx });
      }
    };
    return { kosten, uebernimm };
  }

  /**
   * `von`: Verbindung zum Rest des Stammbaums, der später dazukommt. Liegt er darunter, steht er auf der Seite
   * `seite`; liegt er darüber, soll möglichst alles auf dieser Seite sein, was hinaufreicht.
   */
  private baue(g: Gruppe, von: Verbindung | undefined, seite: Seite): Block {
    const schluessel = `${this.nummer.get(g)} ${von ? `${von.familie.id} ${von.kind}` : ""} ${seite}`;
    const schon = this.fertig.get(schluessel) ?? [];
    const da = schon.find((b) => [...b.annahmen].every(([v, dabei]) => dabei !== this.ohne.has(v)));
    if (da) return da;
    const kinder = g.kinder.filter((v) => v !== von && !this.ohne.has(v));
    const eltern = g.eltern.filter((v) => v !== von && !this.ohne.has(v));
    const haupt = von?.von === g ? (-seite as Seite) : seite;
    const anbauten = [
      ...kinder.filter((v) => this.baue(v.zu, v, 1).oberste <= g.ebene).map((verbindung): Anbau => ({ verbindung, hinauf: false, seite: haupt, innen: haupt })),
      ...eltern.map((verbindung): Anbau => ({ verbindung, hinauf: true, seite: haupt, innen: haupt })),
    ];

    // Beim nächsten Versuch mit anderen weggelassenen Linien ist die Lösung von vorhin fast immer schon die beste.
    const vorhin = this.plaene.get(schluessel);
    const passt = vorhin?.anbauten.length === anbauten.length && vorhin.anbauten.every((a) => anbauten.some((b) => b.verbindung === a.verbindung));
    let plan: Plan = passt ? vorhin : { anbauten, gedreht: false };
    let bester = this.setzeZusammen(g, von, seite, kinder, plan);
    const versucht = new Set<string>();
    const probiere = (p: Plan) => {
      const kennung = `${p.gedreht}${p.anbauten.map((a) => ` ${anbauten.findIndex((b) => b.verbindung === a.verbindung)},${a.seite},${a.innen}`).join("")}`;
      if (versucht.has(kennung)) return false;
      versucht.add(kennung);
      const b = this.setzeZusammen(g, von, seite, kinder, p);
      if (b.kosten >= bester.kosten - 1e-6) return false;
      bester = b;
      plan = p;
      return true;
    };
    const drehen = g.personen.length > 1 ? [false, true] : [false];
    for (let runde = 0, besser = true; runde < (passt ? 1 : 3) && besser; runde++) {
      besser = drehen.length > 1 && probiere({ ...plan, gedreht: !plan.gedreht });
      for (const { verbindung } of anbauten) {
        const jetzt = plan.anbauten.find((a) => a.verbindung === verbindung)!;
        const rest = plan.anbauten.filter((a) => a !== jetzt);
        for (const s of jetzt.hinauf ? ([-1, 1] as const) : ([-1, 0, 1] as const)) {
          // Am Rand gehört nach außen, was im Block selbst hinaufreicht.
          for (const innen of s ? [s] : ([-1, 1] as const)) {
            for (let stelle = 0; stelle <= (s ? rest.length : 0); stelle++) {
              // Nur die Reihenfolge auf derselben Seite macht einen Unterschied.
              if (stelle < rest.length && s && rest[stelle]!.seite !== s) continue;
              const neu = [...rest.slice(0, stelle), { ...jetzt, seite: s, innen }, ...rest.slice(stelle)];
              for (const gedreht of jetzt.hinauf ? drehen : [plan.gedreht]) if (probiere({ anbauten: neu, gedreht })) besser = true;
            }
          }
        }
      }
    }
    for (const v of [...g.kinder, ...g.eltern]) if (this.aufKreis.has(v)) bester.annahmen.set(v, !this.ohne.has(v));
    for (const { block } of bester.teile) for (const [v, dabei] of block.annahmen) bester.annahmen.set(v, dabei);
    this.plaene.set(schluessel, plan);
    this.fertig.set(schluessel, [...schon, bester]);
    return bester;
  }

  private setzeZusammen(g: Gruppe, von: Verbindung | undefined, seite: Seite, kinder: Verbindung[], { anbauten, gedreht }: Plan): Block {
    const teile: { block: Block; dx: number }[] = [];
    const links: Rand = new Array<number>(this.ebenen).fill(Infinity);
    const rechts: Rand = new Array<number>(this.ebenen).fill(-Infinity);
    const kindX = new Map<Verbindung, number>();
    /** Stellen in der Generation der Eltern, die durch hinaufreichende Blöcke schon besetzt sind. */
    const besetzt: [number, number][] = [];
    let strafe = 0;

    const dehne = (ebene: number, von: number, bis: number) => {
      if (von < links[ebene]!) links[ebene] = von;
      if (bis > rechts[ebene]!) rechts[ebene] = bis;
    };
    /** Rückt den Block von außen so nahe wie möglich heran, aber nicht näher als bis `wunsch`. */
    const stelleDazu = (block: Block, s: Seite, wunsch: number | undefined, geschwister?: Verbindung) => {
      let dx = wunsch ?? -s * Infinity;
      const [seine, unsere] = s > 0 ? [block.links, rechts] : [block.rechts, links];
      for (let ebene = 0; ebene < this.ebenen; ebene++) {
        const [rand, nachbar] = [seine[ebene]!, unsere[ebene]!];
        if (!Number.isFinite(rand) || !Number.isFinite(nachbar)) continue;
        // Enger nur, wenn dort wirklich die Geschwister nebeneinander stehen und niemand aus einer anderen Familie.
        const eng = geschwister && ebene === block.gruppe.ebene && rand === (s > 0 ? block.x : block.x + block.gruppe.breite) && geschwisterRand.has(nachbar);
        const frei = nachbar + s * (eng ? GESCHWISTER : FAMILIEN) - rand;
        dx = s > 0 ? Math.max(dx, frei) : Math.min(dx, frei);
      }
      if (!Number.isFinite(dx)) dx = 0;
      for (let ebene = 0; ebene < this.ebenen; ebene++) dehne(ebene, block.links[ebene]! + dx, block.rechts[ebene]! + dx);
      if (Number.isFinite(block.links[g.ebene]!)) besetzt.push([block.links[g.ebene]! + dx, block.rechts[g.ebene]! + dx]);
      teile.push({ block, dx });
      return dx;
    };
    const geschwisterRand = new Set<number>();
    const setzeKind = (v: Verbindung, s: Seite, innen: Seite) => {
      const block = this.baue(v.zu, v, innen);
      const dx = stelleDazu(block, s, undefined, v);
      geschwisterRand.add(block.x + dx).add(block.x + block.gruppe.breite + dx);
      const x = personIn(v.zu, block.x + dx, block.gedreht, v.kind);
      kindX.set(v, x);
      for (let n = g.ebene + 1; n < v.zu.ebene; n++) dehne(n, x - DURCHGANG, x + DURCHGANG);
    };

    // Zuerst die Kinder, die nur nach unten Verwandte haben, je Ehe beisammen.
    const wahl = new Map(anbauten.map((a) => [a.verbindung, a]));
    const ort = (v: Verbindung) => paarIn(g, 0, gedreht, v);
    const reihe = kinder.filter((v) => !wahl.get(v)?.seite).sort((a, b) => ort(a) - ort(b));
    for (const v of reihe) setzeKind(v, 1, wahl.get(v)?.innen ?? 1);

    // Die Eltern über die Mitte ihrer Kinder, oder daneben, wenn dort schon jemand steht.
    const mitten = [...new Set(reihe.map((v) => v.familie))].map((f) => {
      const seine = reihe.filter((v) => v.familie === f);
      const xs = seine.map((v) => kindX.get(v)!);
      return (xs[0]! + xs.at(-1)!) / 2 - ort(seine[0]!);
    });
    const x = freieStelle(mitten.length ? mitten.reduce((a, b) => a + b, 0) / mitten.length : 0, g.breite, besetzt);
    dehne(g.ebene, x, x + g.breite);

    const eigene = new Map<Familie, { ebene: number; oben: number; unten: number[] }>();
    const vorbei: { ebene: number; buendel: Buendel }[] = [];
    const lege = (v: Verbindung, oben: number, unten: number, schon: number[] = []) => {
      const da = eigene.get(v.familie);
      if (da) da.unten.push(unten);
      else eigene.set(v.familie, { ebene: v.von.ebene, oben, unten: [...schon, unten] });
      for (let n = v.von.ebene + 1; n < v.zu.ebene; n++) vorbei.push({ ebene: n, buendel: buendle(unten, [unten]) });
    };

    for (const a of anbauten) {
      const v = a.verbindung;
      if (!a.seite) continue;
      if (!a.hinauf) {
        setzeKind(v, a.seite, a.innen);
        continue;
      }
      const block = this.baue(v.von, v, -a.seite as Seite);
      const unten = personIn(g, x, gedreht, v.kind);
      for (let n = v.von.ebene + 1; n < g.ebene; n++) dehne(n, unten - DURCHGANG, unten + DURCHGANG);
      // Von oben gerade herunter, wenn dort Platz ist.
      const dx = stelleDazu(block, a.seite, unten - block.offen!.oben);
      lege(v, block.offen!.oben + dx, unten, block.offen!.unten.map((u) => u + dx));
    }
    for (const v of kinder) lege(v, paarIn(g, x, gedreht, v), kindX.get(v)!);

    // Was hinaufreicht, soll auf der gewünschten Seite sein, sonst kreuzt es später den Rest.
    const haupt = von?.von === g ? -seite : seite;
    if (von) for (const a of anbauten) if (a.seite !== haupt) strafe += a.seite ? 0.8 : 0.4;
    // Ohne Grund nicht drehen: Der erste Partner steht links.
    if (gedreht) strafe += 0.05;

    // Die Reihenfolge der Geburt nur aufgeben, wenn es etwas bringt.
    const unordnung = anbauten.filter((a) => !a.hinauf && a.seite).length * 0.1;

    let offen: Buendel | undefined;
    if (von?.von === g) {
      offen = buendle(paarIn(g, x, gedreht, von), eigene.get(von.familie)?.unten ?? []);
      eigene.delete(von.familie);
    }
    const neue = [...[...eigene.values()].map(({ ebene, oben, unten }) => ({ ebene, buendel: buendle(oben, unten) })), ...vorbei];
    const gegen = (ebene: number, b: Buendel) => {
      let zahl = 0;
      for (const { block, dx } of teile) for (const c of block.buendel.get(ebene) ?? []) zahl += kreuzungen(b, c, dx);
      return zahl;
    };
    let fest = unordnung;
    for (const { block } of teile) fest += block.fest;
    neue.forEach(({ ebene, buendel }, i) => {
      fest += gegen(ebene, buendel) + (buendel.bis - buendel.von) / LAENGE_JE_KREUZUNG;
      for (const n of neue.slice(i + 1)) if (n.ebene === ebene) fest += kreuzungen(buendel, n.buendel);
    });
    let kosten = fest + strafe;
    if (von) {
      const unten = von.von === g;
      const kind = personIn(g, x, gedreht, von.kind);
      const rest = offen ? buendle(offen.oben, [...offen.unten, seite * FERN]) : buendle(kind, [kind]);
      const ebene = unten ? g.ebene : g.ebene - 1;
      kosten += gegen(ebene, rest);
      for (const n of neue) if (n.ebene === ebene) kosten += kreuzungen(rest, n.buendel);
      if (offen) kosten += (seite > 0 ? offen.oben - offen.von : offen.bis - offen.oben) / LAENGE_JE_KREUZUNG;
    }

    return {
      teile, gruppe: g, x, gedreht, links, rechts, fest, kosten, annahmen: new Map(),
      ...(offen && { offen }),
      oberste: links.findIndex(Number.isFinite),
      get buendel() {
        // Erst wenn der Block genommen wird; beim Probieren entstehen viele, die niemand braucht.
        const alle = new Map<number, Buendel[]>();
        const dazu = (ebene: number, b: Buendel) => void (alle.get(ebene) ?? alle.set(ebene, []).get(ebene)!).push(b);
        for (const { ebene, buendel } of neue) dazu(ebene, buendel);
        for (const { block, dx } of teile) {
          for (const [ebene, liste] of block.buendel) for (const b of liste) dazu(ebene, dx ? { oben: b.oben + dx, unten: b.unten.map((u) => u + dx), von: b.von + dx, bis: b.bis + dx } : b);
        }
        Object.defineProperty(this, "buendel", { value: alle });
        return alle;
      },
    };
  }
}

/** Möglichst nahe an `wunsch`, ohne die besetzten Stücke zu berühren. */
function freieStelle(wunsch: number, breite: number, besetzt: [number, number][]): number {
  const frei = (x: number) => besetzt.every(([von, bis]) => x + breite + FAMILIEN <= von + 0.01 || x >= bis + FAMILIEN - 0.01);
  if (frei(wunsch)) return wunsch;
  return besetzt
    .flatMap(([von, bis]) => [von - FAMILIEN - breite, bis + FAMILIEN])
    .filter(frei)
    .reduce((a, b) => (Math.abs(a - wunsch) <= Math.abs(b - wunsch) ? a : b));
}
