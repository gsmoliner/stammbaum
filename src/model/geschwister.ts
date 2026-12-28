import { elternVon, alleKinderVon, familienVon, geschwisterVon, partnerIds, partnerIn, partnerschaftenVon } from "@/model/abfragen";
import type { Knoten } from "@/model/baumlayout";
import { elternpaare } from "@/model/elternlinien";
import type { Person, Stammbaum } from "@/model/typen";

/** Was aufgeklappt ist: die Geschwister eines Vorfahren, oder Partner und Kinder von Geschwistern der mittleren Person. */
export type Klappe = "geschwister" | "familie";
export const klappschluessel = (was: Klappe, personId: string) => `${was}:${personId}`;

export interface Geschwisterteil {
  knoten: Knoten;
  /** Je Elternpaar, wer davon im Bild ist; leer, wenn von den Eltern niemand zu sehen ist. */
  paare: Knoten[][];
}

/** Wer links und rechts neben jemandem steht, von links nach rechts. */
export interface Neben {
  links: Geschwisterteil[];
  rechts: Geschwisterteil[];
}

export interface Geschwisterplan {
  neben: Map<Knoten, Neben>;
  /** Alle dazugekommenen Knoten, auch Partner und Kinder. */
  dazu: Knoten[];
  /** Wo ein Knopf zum Auf- und Zuklappen hingehört. */
  klappen: Map<Knoten, { was: Klappe; offen: boolean; seite: -1 | 1 }>;
}

/** Eigene Knoten in der Form von family-chart, das keine Geschwister kennt; die Stelle bekommen sie später. */
const neuerKnoten = (id: string, parent?: Knoten) => ({ data: { id }, x: 0, y: 0, ...(parent && { parent }) }) as unknown as Knoten;

const gleich = (a: Knoten[], b: Knoten[]) => a.length === b.length && a.every((k) => b.includes(k));

/**
 * Die Geschwister der mittleren Person stehen immer daneben, die der Vorfahren nur aufgeklappt, der Vater mit seinen
 * links, die Mutter mit ihren rechts: So bleiben die Eltern beisammen.
 */
export function planeGeschwister(
  baum: Stammbaum,
  knoten: Knoten[],
  mitte: Knoten,
  offen: ReadonlySet<string>,
  mitPartnern: boolean,
  istLeer: (id: string) => boolean,
): Geschwisterplan {
  const plan: Geschwisterplan = { neben: new Map(), dazu: [], klappen: new Map() };
  const imBild = new Set(knoten.map((k) => k.data.id));
  const da = new Set(imBild);

  const suche = (k: Knoten, person: Person) => {
    const eltern = k.parents ?? [];
    return geschwisterVon(baum, person).flatMap((g) => {
      if (imBild.has(g.person.id)) return [];
      const paare = elternpaare(baum, g.person)
        // Ein leeres Feld gehört zum ersten Elternpaar.
        .map((f) => eltern.filter((e) => partnerIds(f).includes(e.data.id) || (istLeer(e.data.id) && f.id === person.elternFamilieId)))
        .filter((p) => p.length);
      return paare.length || !eltern.length ? [{ person: g.person, paare }] : [];
    });
  };

  const mitFamilie = (k: Knoten, person: Person) => {
    const partner = mitPartnern ? partnerschaftenVon(baum, person).flatMap((f) => partnerIn(baum, f, person) ?? []) : [];
    const kinder = [...new Map(familienVon(baum, person).flatMap((f) => alleKinderVon(baum, f)).map((p) => [p.id, p])).values()];
    if (!partner.length && !kinder.length) return;
    const auf = offen.has(klappschluessel("familie", person.id));
    plan.klappen.set(k, { was: "familie", offen: auf, seite: 1 });
    if (!auf) return;
    k.spouses = partner.map((p) => neuerKnoten(p.id));
    // Nach Partnerschaften geordnet, damit sich die Linien nicht kreuzen.
    const wo = (kind: Person) => partner.findIndex((p) => elternpaare(baum, kind).some((f) => partnerIds(f).includes(p.id) && partnerIds(f).includes(person.id)));
    k.children = [...kinder].sort((a, b) => wo(a) - wo(b)).map((p) => neuerKnoten(p.id, k));
    plan.dazu.push(...k.spouses, ...k.children);
  };

  const stelle = (k: Knoten, person: Person, seite?: -1 | 1) => {
    const erstes = elternVon(baum, person).map((e) => e.id);
    const eigenes = (k.parents ?? []).filter((e) => erstes.includes(e.data.id) || istLeer(e.data.id));
    const reihe = baum.familien[person.elternFamilieId ?? ""] ? alleKinderVon(baum, baum.familien[person.elternFamilieId!]!).map((p) => p.id) : [];
    const mitteX = mittelX(k.parents ?? []);
    // Halbgeschwister ganz außen, auf der Seite des gemeinsamen Elternteils.
    const ganzLinks: Geschwisterteil[] = [], links: Geschwisterteil[] = [], rechts: Geschwisterteil[] = [], ganzRechts: Geschwisterteil[] = [];
    for (const { person: g, paare } of suche(k, person)) {
      if (da.has(g.id)) continue;
      da.add(g.id);
      const teil = { knoten: neuerKnoten(g.id), paare };
      plan.dazu.push(teil.knoten);
      const voll = reihe.includes(g.id) && (!paare.length || paare.some((p) => gleich(p, eigenes)));
      if (voll) (reihe.indexOf(g.id) < reihe.indexOf(person.id) ? links : rechts).push(teil);
      else (paare.length && mittelX(paare[0]!) < mitteX ? ganzLinks : ganzRechts).push(teil);
      if (k === mitte) mitFamilie(teil.knoten, g);
    }
    const nachReihe = (a: Geschwisterteil, b: Geschwisterteil) => reihe.indexOf(a.knoten.data.id) - reihe.indexOf(b.knoten.data.id);
    links.sort(nachReihe);
    rechts.sort(nachReihe);
    const halb = [...ganzLinks, ...ganzRechts];
    plan.neben.set(
      k,
      !seite ? { links: [...ganzLinks, ...links], rechts: [...rechts, ...ganzRechts] }
      : seite < 0 ? { links: [...halb, ...links, ...rechts], rechts: [] }
      : { links: [], rechts: [...links, ...rechts, ...halb] },
    );
  };

  stelle(mitte, baum.personen[mitte.data.id]!);
  const gehe = (k: Knoten) => {
    const eltern = [...(k.parents ?? [])].sort((a, b) => a.x - b.x);
    const person = baum.personen[k.data.id];
    const zweites = baum.familien[person?.weitereElternFamilieId ?? ""];
    const erstes = person ? elternVon(baum, person).map((e) => e.id) : [];
    for (const e of eltern) {
      const p = baum.personen[e.data.id];
      if (!p) continue;
      const im2 = !!zweites && partnerIds(zweites).includes(p.id) && !erstes.includes(p.id);
      const paar = eltern.filter((x) => (!!zweites && partnerIds(zweites).includes(x.data.id) && !erstes.includes(x.data.id)) === im2);
      const seite = paar.length > 1 ? (paar[0] === e ? -1 : 1) : p.geschlecht === "w" ? 1 : -1;
      if (e.parents?.length && suche(e, p).length) {
        const auf = offen.has(klappschluessel("geschwister", p.id));
        plan.klappen.set(e, { was: "geschwister", offen: auf, seite });
        if (auf) stelle(e, p, seite);
      }
      gehe(e);
    }
  };
  gehe(mitte);
  return plan;
}

const mittelX = (ks: Knoten[]) => (ks.length ? (Math.min(...ks.map((k) => k.x)) + Math.max(...ks.map((k) => k.x))) / 2 : 0);

interface Block {
  knoten: Knoten[];
  /** Äußerste Stelle je Generation. */
  links: Map<number, number>;
  rechts: Map<number, number>;
}

/** Stellt alles nebeneinander, Partner in einer Reihe. Die mittlere Person mit ihren Nachkommen bleibt, wo sie ist. */
export function stelleGeschwister({ neben, klappen }: Geschwisterplan, knoten: Knoten[], mitte: Knoten, quer: number, tief: number) {
  const alsBlock = (ks: Knoten[]): Block => {
    const b: Block = { knoten: ks, links: new Map(), rechts: new Map() };
    for (const k of ks) {
      b.links.set(k.y, Math.min(b.links.get(k.y) ?? Infinity, k.x));
      b.rechts.set(k.y, Math.max(b.rechts.get(k.y) ?? -Infinity, k.x));
    }
    return b;
  };
  const verschoben = (b: Block, dx: number) => {
    for (const k of b.knoten) k.x += dx;
    return alsBlock(b.knoten);
  };
  /** `dazu` so nahe wie möglich neben `b`. */
  const setzeAn = (b: Block, dazu: Block, seite: -1 | 1): Block => {
    let dx = -Infinity;
    for (const y of b.links.keys()) {
      if (!dazu.links.has(y)) continue;
      dx = Math.max(dx, seite > 0 ? b.rechts.get(y)! + quer - dazu.links.get(y)! : dazu.rechts.get(y)! + quer - b.links.get(y)!);
    }
    return alsBlock([...b.knoten, ...verschoben(dazu, Number.isFinite(dx) ? seite * dx : 0).knoten]);
  };
  const alsFamilie = (k: Knoten, y: number): Block => {
    const partner = k.spouses ?? [];
    const reihe = partner.length === 2 ? [partner[0]!, k, partner[1]!] : [k, ...partner];
    reihe.forEach((r, i) => { r.x = i * quer; r.y = y; });
    const kinder = k.children ?? [];
    kinder.forEach((c, i) => { c.x = ((reihe.length - 1) / 2 + i - (kinder.length - 1) / 2) * quer; c.y = y + tief; });
    return alsBlock([...reihe, ...kinder]);
  };
  const mitGeschwistern = (b: Block, k: Knoten): Block => {
    const { links, rechts } = neben.get(k) ?? { links: [], rechts: [] };
    for (const g of [...links].reverse()) b = setzeAn(b, alsFamilie(g.knoten, k.y), -1);
    for (const g of rechts) b = setzeAn(b, alsFamilie(g.knoten, k.y), 1);
    return b;
  };

  const vorfahren = new Set<Knoten>();
  const sammle = (k: Knoten) => k.parents?.forEach((e) => { vorfahren.add(e); sammle(e); });
  sammle(mitte);
  mitGeschwistern(alsBlock(knoten.filter((k) => !vorfahren.has(k))), mitte);

  // Ohne Geschwister bei den Vorfahren bleibt deren Anordnung, wie family-chart sie gerechnet hat.
  if (![...klappen.values()].some((k) => k.was === "geschwister" && k.offen)) return;
  // Eltern stehen dicht beisammen; was darüber mehr Platz braucht, rückt nach beiden Seiten gleich weit weg.
  const nachOben = (k: Knoten): Block | undefined => {
    const eltern = [...(k.parents ?? [])].sort((a, b) => a.x - b.x);
    if (!eltern.length) return undefined;
    const reihe = eltern.map((e) => mitGeschwistern(alsBlock([e]), e)).reduce((a, b) => setzeAn(a, b, 1));
    const hier = verschoben(reihe, k.x - mittelX(eltern));
    const oben = eltern.flatMap((e) => nachOben(e) ?? []);
    if (!oben.length) return hier;
    const versatz: number[] = [];
    let bisher: Block | undefined;
    for (const b of oben) {
      const rechts = bisher?.rechts;
      const dx = Math.max(0, ...[...b.links].map(([y, x]) => (rechts?.get(y) ?? -Infinity) + quer - x));
      versatz.push(dx);
      bisher = alsBlock([...(bisher?.knoten ?? []), ...verschoben(b, dx).knoten]);
    }
    const zurueck = versatz.reduce((a, b) => a + b, 0) / versatz.length;
    return alsBlock([...hier.knoten, ...verschoben(bisher!, -zurueck).knoten]);
  };
  nachOben(mitte);
}
