import { aktuellePartnerschaft, familienVon, istFruehere, paarart, partnerIds, partnerschaftenVon, weitereKinderVon } from "@/model/abfragen";
import type { Baumbild, Kasten, Linie } from "@/model/baumlayout";
import { elternpaare, endeVersatz, kennzeichne, type Ende } from "@/model/elternlinien";
import { Baumeister, BREITE, buendle, gruppenbreite, kreuzungenWenn, paarIn, SCHRITT, type Buendel, type Gruppe, type Verbindung } from "@/model/familienbloecke";
import { aufsBild, istLiegend, linienzug, rahmenUm, type Richtung, type Stelle } from "@/model/richtung";
import { mitPartnern, reiheVonOben, staple, type Paarung, type Punkt } from "@/model/stapel";
import type { Familie, Stammbaum } from "@/model/typen";

export const KLEINER_KASTEN = { breite: BREITE, hoehe: 122 };
const TEIL_LUECKE = 200;
/** Freiraum über und unter den Querlinien zwischen zwei Generationen. */
const LINIEN_RAND = 26;
const SPUR = 16;
/** So weit müssen Querlinien auf derselben Höhe auseinander sein, sonst sehen sie wie eine aus. */
const SPUR_ABSTAND = 40;

const LIEGEND = (KLEINER_KASTEN.hoehe + 48) / SCHRITT;

/**
 * Zeichnet alle Personen auf einmal, nach Generationen geordnet: Ebenen vergeben, aus Familien Blöcke bauen
 * (`familienbloecke.ts`), Höhen der Querlinien verteilen. `getrennt`: Wer eingeheiratet hat und selbst Eltern im
 * Stammbaum hat, steht zweimal da, bei den Eltern und beim Partner; dafür bleibt jede Familie für sich.
 * `uebereinander`: Partner in einer Spalte; liegend stehen sie ohnehin so.
 */
export function berechneGesamtbild(baum: Stammbaum, mitteId?: string, gast = false, richtung: Richtung = "runter", getrennt = false, uebereinander = false): Baumbild {
  const kaesten: Kasten[] = [];
  const linien: Linie[] = [];
  for (const teil of ordneAn(baum, gast, getrennt, uebereinander && !istLiegend(richtung))) zeichne(baum, gast, richtung, teil, kaesten, linien);
  const mitte = kaesten.find((k) => k.personId === mitteId) ?? kaesten[0] ?? { x: 0, y: 0 };
  return { kaesten, linien, mitte: { x: mitte.x, y: mitte.y }, rahmen: rahmenUm(kaesten, KLEINER_KASTEN) };
}

/** Wer verwandt ist, ändert sich selten: Bei neuen Namen, Daten oder Fotos bleibt die Anordnung und muss nicht neu berechnet werden. */
const gemerkt = new Map<string, Gruppe[][]>();
const MERKE = 4;

function ordneAn(baum: Stammbaum, gast: boolean, getrennt: boolean, gestapelt: boolean): Gruppe[][] {
  const schluessel = JSON.stringify([getrennt, gestapelt && Object.values(baum.personen).filter((p) => p.familienIds.length > 1).map((p) => partnerschaftenVon(baum, p).map((f) => [f.id, istFruehere(baum, f, gast)])), Object.values(baum.personen).map((p) => [p.id, getrennt && p.geschlecht, p.familienIds, p.weitereElternFamilieId]), Object.values(baum.familien).map((f) => [f.id, f.partner1Id, f.partner2Id, f.kinderIds])]);
  const da = gemerkt.get(schluessel);
  if (da) return da;
  const { gruppen, daneben } = bildeGruppen(baum);
  const teile = zusammenhaengende(gruppen).sort((a, b) => zaehle(b) - zaehle(a));
  let links = 0;
  const fertig = teile.map((ganz) => {
    vergibEbenen(ganz);
    const teil = getrennt ? trenne(baum, gast, ganz, gestapelt) : ganz;
    if (!getrennt) {
      if (gestapelt) teil.forEach((g) => stapleGruppe(baum, gast, g));
      ordne(teil);
    }
    const linkerRand = Math.min(...teil.map((g) => g.x));
    for (const g of teil) g.x += links - linkerRand;
    links = Math.max(...teil.map((g) => g.x + g.breite)) + TEIL_LUECKE;
    return teil;
  });
  for (const { v, wie } of daneben) {
    v.zu = wie.zu;
    v.von.kinder.push(v);
    v.zu.eltern.push(v);
  }
  gemerkt.set(schluessel, fertig);
  if (gemerkt.size > MERKE) gemerkt.delete(gemerkt.keys().next().value!);
  return fertig;
}

const zaehle = (teil: Gruppe[]) => teil.reduce((n, g) => n + g.personen.length, 0);

/** `daneben`: Verbindungen zwischen denselben Gruppen wie `wie`, etwa zu Vater und Stiefvater neben der Mutter. Fürs Anordnen zählt eine. */
function bildeGruppen(baum: Stammbaum): { gruppen: Gruppe[]; daneben: { v: Verbindung; wie: Verbindung }[] } {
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
      breite: gruppenbreite(personen.length),
    };
    gruppen.push(gruppe);
    for (const id of personen) gruppeVon.set(id, gruppe);
  }
  const daneben: { v: Verbindung; wie: Verbindung }[] = [];
  const familien = Object.values(baum.familien);
  // Zuerst überall das Elternpaar für den Baum.
  const kinder = [...familien.map((f) => [f, f.kinderIds] as const), ...familien.map((f) => [f, weitereKinderVon(baum, f).map((k) => k.id)] as const)];
  for (const [familie, ihre] of kinder) {
    const von = gruppeVon.get(partnerIds(familie).find((id) => gruppeVon.has(id)) ?? "");
    if (!von) continue;
    for (const kind of ihre) {
      const zu = gruppeVon.get(kind);
      // Stünden Elternteil und Kind in derselben Gruppe (Heirat mit einem Stiefkind), gäbe es keine Generation dazwischen.
      if (!zu || zu === von) continue;
      const v = { familie, paar: partnerIds(familie).filter((id) => von.personen.includes(id)), von, zu, kind };
      const wie = zu.eltern.find((e) => e.von === von && e.kind === kind);
      if (wie) {
        daneben.push({ v, wie });
        continue;
      }
      von.kinder.push(v);
      zu.eltern.push(v);
    }
  }
  return { gruppen, daneben };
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

/** Mitte des Kästchens. */
const personX = (g: Gruppe, id: string) => (g.stapel ? g.x + g.breite / 2 : g.x + g.personen.indexOf(id) * SCHRITT + KLEINER_KASTEN.breite / 2);

/** Hatte eine Person alle anderen zu Partnern, folgen diese nach der Zeit. */
function mehrerePartner(baum: Stammbaum, gast: boolean, personen: string[]): string[] | undefined {
  if (personen.length < 3) return undefined;
  for (const id of personen) {
    const partner = [...new Set(partnerschaftenVon(baum, baum.personen[id]!).flatMap(partnerIds))].filter((p) => p !== id && personen.includes(p));
    if (partner.length === personen.length - 1) {
      const aktuell = aktuellePartnerschaft(baum, baum.personen[id]!, gast);
      return mitPartnern(id, partner, partner.find((p) => aktuell && partnerIds(aktuell).includes(p)));
    }
  }
  return undefined;
}

function stapleGruppe(baum: Stammbaum, gast: boolean, g: Gruppe) {
  const eltern = new Map<string, number>();
  for (const v of g.eltern) {
    // Vater und Stiefvater neben der Mutter: eine Verbindung, aber zwei Linien.
    const paare = elternpaare(baum, baum.personen[v.kind]!).filter((f) => partnerIds(f).some((id) => v.von.personen.includes(id)));
    eltern.set(v.kind, (eltern.get(v.kind) ?? 0) + Math.max(1, paare.length));
  }
  g.personen = mehrerePartner(baum, gast, g.personen) ?? reiheVonOben(g.personen, eltern);
  const hatKinder = (f: Familie) => [...f.kinderIds, ...weitereKinderVon(baum, f).map((k) => k.id)].some((id) => id in baum.personen && !g.personen.includes(id));
  const familien = new Set(g.zweite ? [] : g.personen.flatMap((id) => familienVon(baum, baum.personen[id]!)));
  const paarungen = [...familien].map((f): Paarung<string> => ({ schluessel: f.id, wer: partnerIds(f).filter((id) => g.personen.includes(id)), kinder: hatKinder(f), frueher: istFruehere(baum, f, gast) }));
  g.stapel = staple(g.personen, eltern, paarungen, KLEINER_KASTEN.breite / 2);
  g.breite = KLEINER_KASTEN.breite + 2 * g.stapel.extra;
}

/** Wo die Linie von den Eltern beim Kind ankommt; `versatz`: so weit neben der Mitte, wenn es zwei Elternpaare hat. */
function ankunft(v: Verbindung, versatz = 0): number {
  const [mitte, ende] = [personX(v.zu, v.kind), endeVon(v)];
  const neben = v.zu.stapel?.an.get(v.kind);
  if (!neben) return mitte + ende * versatz;
  const seite = ende || (v.zu.gespiegelt ? -1 : 1);
  return mitte + seite * Math.abs(seite === (v.zu.gespiegelt ? -1 : 1) ? neben.rechts : (neben.links ?? neben.rechts));
}

/** Auf welcher Seite des Kindes die Linie endet, wenn es zwei Elternpaare hat. */
function endeVon(v: Verbindung): Ende {
  const andere = v.zu.eltern.find((e) => e.kind === v.kind && e !== v);
  if (!andere) return 0;
  return familienX(v) < familienX(andere) ? -1 : 1;
}

/** Punkt, von dem die Linie zu den Kindern ausgeht: zwischen den Partnern, sonst unter der einzelnen Person. */
const familienX = (v: Verbindung) => (v.von.stapel ? paarIn(v.von, v.von.x, !!v.von.gespiegelt, v) : v.paar.reduce((s, id) => s + personX(v.von, id), 0) / v.paar.length);

/** Ein Zusammenhang ohne Kreise: was übrig bleibt, schließt einen. `ohne` wird nicht verwendet. */
function kreisschluesse(teil: Gruppe[], ohne: ReadonlySet<Verbindung> = new Set()): { offen: Verbindung[]; ganz: boolean } {
  const gesehen = new Set([teil[0]!]);
  const benutzt = new Set<Verbindung>();
  for (const g of gesehen) {
    for (const v of [...g.kinder, ...g.eltern]) {
      const n = v.von === g ? v.zu : v.von;
      if (ohne.has(v) || gesehen.has(n)) continue;
      gesehen.add(n);
      benutzt.add(v);
    }
  }
  return { offen: teil.flatMap((g) => g.kinder).filter((v) => !benutzt.has(v)), ganz: gesehen.size === teil.length };
}

/** Nimmt nach und nach alles weg, was nur an einer Stelle hängt; übrig bleiben Kreise und was sie verbindet. */
function kern(teil: Gruppe[]): Verbindung[] {
  const uebrig = new Set(teil.flatMap((g) => g.kinder));
  const offen = [...teil];
  for (const g of offen) {
    const seine = [...g.kinder, ...g.eltern].filter((v) => uebrig.has(v));
    if (seine.length !== 1) continue;
    uebrig.delete(seine[0]!);
    offen.push(seine[0]!.von === g ? seine[0]!.zu : seine[0]!.von);
  }
  return [...uebrig];
}

/** So viele oberste Paare kommen als Ausgangspunkt in Frage, und so viele Kreise werden genau durchprobiert. */
const WURZELN = 4;
const KREISE = 8;

/**
 * Heiraten Verwandte oder zwei Paare aus denselben Familien, schließt sich ein Kreis; eine Linie muss dann quer durch
 * den Stammbaum. Welche das ist und bei welchem Paar der Aufbau beginnt, wird ausprobiert.
 */
function ordne(teil: Gruppe[]) {
  let ohne = new Set(kreisschluesse(teil).offen);
  const aufKreis = ohne.size ? kern(teil).filter((v) => kreisschluesse(teil, new Set([v])).ganz) : [];
  const meister = new Baumeister(teil, new Set(aufKreis));
  const nachkommen = (g: Gruppe) => {
    const alle = new Set([g]);
    for (const a of alle) a.kinder.forEach((v) => alle.add(v.zu));
    return alle.size;
  };
  const wurzeln = teil
    .filter((g) => !g.eltern.length)
    .map((g) => ({ g, zahl: nachkommen(g) }))
    .sort((a, b) => b.zahl - a.zahl)
    .slice(0, WURZELN)
    .map(({ g }) => g);
  let wurzel = wurzeln[0] ?? teil[0]!;
  let bester = meister.ordne(wurzel, ohne);
  const probiere = (w: Gruppe, o: Set<Verbindung>) => {
    const neu = meister.ordne(w, o);
    if (neu.kosten >= bester.kosten - 1e-6) return;
    [bester, wurzel, ohne] = [neu, w, o];
  };
  const wurzelnDurch = () => wurzeln.forEach((w) => w !== wurzel && probiere(w, ohne));
  wurzelnDurch();
  for (let vorher = Infinity; ohne.size && ohne.size <= KREISE && bester.kosten < vorher; ) {
    vorher = bester.kosten;
    for (const weg of [...ohne]) {
      for (const statt of aufKreis) {
        if (ohne.has(statt) || !ohne.has(weg)) continue;
        const neu = new Set([...ohne].map((v) => (v === weg ? statt : v)));
        if (kreisschluesse(teil, neu).ganz) probiere(wurzel, neu);
      }
    }
    wurzelnDurch();
  }
  bester.uebernimm();
}

/** Freiraum zwischen zwei Familien, die für sich stehen. */
const STAMM_LUECKE = 200;

/** Löst alle Verbindungen bis auf eine je Paar; an ihrer Stelle steht die Person bei den Eltern ein zweites Mal. */
function trenne(baum: Stammbaum, gast: boolean, teil: Gruppe[], gestapelt: boolean): Gruppe[] {
  const zweite: { stelle: Gruppe; v: Verbindung }[] = [];
  const loese = (v: Verbindung) => {
    const stelle: Gruppe = { personen: [v.kind], eltern: [v], kinder: [], ebene: 0, x: 0, breite: gruppenbreite(1), zweite: true };
    v.zu.eltern = v.zu.eltern.filter((e) => e !== v);
    v.zu = stelle;
    zweite.push({ stelle, v });
  };
  for (const g of teil) {
    // Wie früher üblich bleibt die Familie des Mannes beisammen; irgendeine Regel braucht es, und die kennt jeder.
    const fuerDenBaum = g.eltern.filter((v) => baum.personen[v.kind]?.elternFamilieId === v.familie.id);
    const bleibt = fuerDenBaum.find((v) => baum.personen[v.kind]?.geschlecht === "m") ?? fuerDenBaum[0] ?? g.eltern[0];
    g.eltern.filter((v) => v !== bleibt).forEach(loese);
  }
  // Heiratet jemand in die eigene Nachkommenschaft ein, führte der Weg nach oben sonst im Kreis.
  for (const g of teil) {
    const weg = new Set<Gruppe>();
    for (let o: Gruppe | undefined = g; o && !weg.has(o); o = o.eltern[0]?.von) {
      weg.add(o);
      if (o.eltern[0]?.von === g) loese(o.eltern[0]);
    }
  }
  const alle = [...teil, ...zweite.map((z) => z.stelle)];
  if (gestapelt) alle.forEach((g) => stapleGruppe(baum, gast, g));
  const stammVon = new Map<Gruppe, Stamm>();
  const staemme = alle.filter((g) => !g.eltern.length).map((wurzel) => {
    const gruppen = [wurzel];
    for (const g of gruppen) for (const v of g.kinder) {
      v.zu.ebene = g.ebene + 1;
      gruppen.push(v.zu);
    }
    new Baumeister(gruppen, new Set()).ordne(wurzel, new Set()).uebernimm();
    const stamm: Stamm = { gruppen, nachbarn: [] };
    gruppen.forEach((g) => stammVon.set(g, stamm));
    return stamm;
  });
  const wo = new Map(teil.flatMap((g) => g.personen.map((id) => [id, g] as const)));
  for (const { stelle, v } of zweite) {
    const [a, b] = [stelle, wo.get(v.kind)!];
    stammVon.get(a)!.nachbarn.push({ stamm: stammVon.get(b)!, x: a.x });
    stammVon.get(b)!.nachbarn.push({ stamm: stammVon.get(a)!, x: b.x });
  }
  stelleNebeneinander(staemme);
  return alle;
}

interface Stamm {
  gruppen: Gruppe[];
  /** Wo jemand ein zweites Mal steht, und an welcher Stelle hier. */
  nachbarn: { stamm: Stamm; x: number }[];
}

/** Die größte Familie in der Mitte, verschwägerte auf der Seite, auf der das gemeinsame Paar steht. */
function stelleNebeneinander(staemme: Stamm[]) {
  const mitte = staemme.reduce((a, b) => (b.gruppen.length > a.gruppen.length ? b : a));
  const rand = { [-1]: [] as number[], 1: [] as number[] };
  const gesetzt = new Set<Stamm>();
  const setze = (s: Stamm, seite: -1 | 1) => {
    gesetzt.add(s);
    const reichweite = (nach: -1 | 1) => {
      // Gerade Stellen sind die Generationen, ungerade die Linien dazwischen.
      const weit: number[] = [];
      const dehne = (n: number, x: number) => void (weit[n] = Math.max(weit[n] ?? -Infinity, nach * x));
      for (const g of s.gruppen) {
        dehne(2 * g.ebene, nach > 0 ? g.x + g.breite : g.x);
        for (const v of g.kinder) for (const x of [familienX(v), ankunft(v)]) dehne(2 * g.ebene + 1, x);
      }
      return weit;
    };
    let dx = 0;
    if (gesetzt.size > 1) {
      dx = -Infinity;
      reichweite(-seite as -1 | 1).forEach((innen, n) => {
        const aussen = rand[seite][n];
        if (aussen !== undefined) dx = Math.max(dx, aussen + STAMM_LUECKE + innen);
      });
      if (dx === -Infinity) dx = 0;
      for (const g of s.gruppen) g.x += seite * dx;
    }
    // Auf beiden Seiten: In Generationen, die der Mitte fehlen, kann der Block über sie hinausreichen.
    for (const nach of [-1, 1] as const) {
      reichweite(nach).forEach((x, n) => (rand[nach][n] = Math.max(rand[nach][n] ?? -Infinity, x)));
    }
  };
  setze(mitte, 1);
  const xs = mitte.gruppen.map((g) => g.x);
  const halb = (Math.min(...xs) + Math.max(...xs)) / 2;
  const folge = (s: Stamm, seite: -1 | 1) => {
    if (gesetzt.has(s)) return;
    setze(s, seite);
    [...s.nachbarn].sort((a, b) => seite * (a.x - b.x)).forEach((n) => folge(n.stamm, seite));
  };
  // Von außen nach innen, damit die Wege zur zweiten Stelle kurz sind.
  for (const n of [...mitte.nachbarn].sort((a, b) => Math.abs(b.x - halb) - Math.abs(a.x - halb))) folge(n.stamm, n.x < halb ? -1 : 1);
  staemme.forEach((s) => folge(s, 1));
}

/** Die Linien zwischen einer Generation und der nächsten; auch die, die nur vorbeiführen. */
export interface Strecke extends Buendel {
  familieId: string;
  spur: number;
}

function streckenJeEbene(teil: Gruppe[], kindX: (v: Verbindung) => number): Strecke[][] {
  const ebenen: Strecke[][] = Array.from({ length: Math.max(...teil.map((g) => g.ebene)) + 1 }, () => []);
  for (const g of teil) {
    for (const familie of new Set(g.kinder.map((v) => v.familie))) {
      const seine = g.kinder.filter((v) => v.familie === familie);
      ebenen[g.ebene]!.push({ familieId: familie.id, ...buendle(familienX(seine[0]!), seine.map(kindX)), spur: 0 });
      for (const v of seine) {
        const x = kindX(v);
        for (let n = g.ebene + 1; n < v.zu.ebene; n++) ebenen[n]!.push({ familieId: familie.id, ...buendle(x, [x]), spur: 0 });
      }
    }
  }
  return ebenen;
}

/**
 * Jede Familie bekommt eine eigene Höhe für ihre Querlinie, sonst sähen fremde Kinder wie Geschwister aus. Wer über
 * wem liegt, richtet sich danach, was weniger Kreuzungen ergibt. Liefert die Anzahl der Höhen.
 */
export function verteileSpuren(strecken: Strecke[]): number {
  const quer = strecken
    .map((s) => ({ s, darueber: new Set<Strecke>(), neben: [] as Strecke[], fertig: false }))
    .filter(({ s }) => s.bis - s.von > 0.5)
    .sort((a, b) => a.s.von - b.s.von);
  const zu = new Map(quer.map((q) => [q.s, q]));
  const wuensche: { oben: Strecke; unten: Strecke; gewicht: number }[] = [];
  for (const [i, a] of quer.entries()) {
    for (const b of quer.slice(i + 1)) {
      if (b.s.von > a.s.bis + SPUR_ABSTAND) break;
      a.neben.push(b.s);
      b.neben.push(a.s);
      const vorteil = kreuzungenWenn(b.s, a.s) - kreuzungenWenn(a.s, b.s);
      if (vorteil) wuensche.push({ oben: vorteil > 0 ? a.s : b.s, unten: vorteil > 0 ? b.s : a.s, gewicht: Math.abs(vorteil) });
    }
  }
  const liegtUeber = (oben: Strecke, unten: Strecke) => {
    const offen = new Set([unten]);
    for (const s of offen) {
      if (s === oben) return true;
      zu.get(s)!.darueber.forEach((d) => offen.add(d));
    }
    return false;
  };
  // Das Wichtigste zuerst; was im Kreis liefe, bleibt weg.
  for (const { oben, unten } of wuensche.sort((a, b) => b.gewicht - a.gewicht)) {
    if (!liegtUeber(unten, oben)) zu.get(unten)!.darueber.add(oben);
  }
  let hoehen = 0;
  const setze = (s: Strecke) => {
    const q = zu.get(s)!;
    if (q.fertig) return;
    q.fertig = true;
    let spur = 0;
    for (const d of q.darueber) {
      setze(d);
      spur = Math.max(spur, d.spur + 1);
    }
    const belegt = new Set(q.neben.filter((n) => zu.get(n)!.fertig && n !== s).map((n) => n.spur));
    while (belegt.has(spur)) spur++;
    s.spur = spur;
    hoehen = Math.max(hoehen, spur + 1);
  };
  quer.forEach(({ s }) => setze(s));
  return hoehen;
}

/** Halbe Breite des Bogens, mit dem eine Querlinie über eine fremde Linie springt. */
const BOGEN = 9;

/** Wo die Querlinie einer Familie fremde Linien kreuzt, von links nach rechts; `eng`: Bogen je Kreuzung in Rechenmaß. */
function kreuzungsstellen(s: Strecke, alle: Strecke[], bogen: number): [number, number][] {
  const stellen = alle
    .filter((a) => a.familieId !== s.familieId)
    .flatMap((a) => {
      const gerade = a.unten.every((x) => Math.abs(x - a.oben) < 0.5);
      return [...(gerade || a.spur > s.spur ? [a.oben] : []), ...(gerade || a.spur < s.spur ? a.unten : [])];
    })
    .filter((x) => x > s.von + bogen && x < s.bis - bogen)
    .sort((a, b) => a - b);
  const boegen: [number, number][] = [];
  for (const x of stellen) {
    const letzter = boegen.at(-1);
    if (letzter && x - bogen < letzter[1] + 2) letzter[1] = x + bogen;
    else boegen.push([x - bogen, x + bogen]);
  }
  return boegen;
}

/** In der Richtung, in der die Linie zum Kind läuft. */
const boegenZwischen = (von: number, bis: number, boegen: [number, number][]): [number, number][] =>
  von < bis ? boegen.filter(([a, b]) => a > von && b < bis) : boegen.filter(([a, b]) => a > bis && b < von).map(([a, b]): [number, number] => [b, a]).reverse();

function zeichne(baum: Stammbaum, gast: boolean, richtung: Richtung, teil: Gruppe[], kaesten: Kasten[], linien: Linie[]) {
  const liegend = istLiegend(richtung);
  const kastentiefe = liegend ? KLEINER_KASTEN.breite : KLEINER_KASTEN.hoehe;
  // Gerechnet wird immer mit breiten Kästchen; liegend stehen sie übereinander und brauchen weniger Platz.
  const maszstab = liegend ? LIEGEND : 1;
  const stelle = (quer: number, tief: number): Stelle => [quer * maszstab, tief];
  const kindX = (v: Verbindung) => ankunft(v, endeVersatz(richtung) / maszstab);
  const strecken = streckenJeEbene(teil, kindX);
  const spaltentiefe = strecken.map(() => 0);
  for (const g of teil) spaltentiefe[g.ebene] = Math.max(spaltentiefe[g.ebene]!, (g.stapel?.tiefe ?? 0) * kastentiefe);
  let y = 0;
  const yVon = strecken.map((ebene, nr) => {
    const hier = y;
    y += spaltentiefe[nr]! + kastentiefe + 2 * LINIEN_RAND + Math.max(0, verteileSpuren(ebene) - 1) * SPUR;
    return hier;
  });
  const knickVon = new Map<string, { knick: number; boegen: [number, number][] }>();
  strecken.forEach((ebene, nr) => {
    for (const s of ebene) {
      if (knickVon.has(s.familieId)) continue;
      knickVon.set(s.familieId, { knick: yVon[nr]! + spaltentiefe[nr]! + kastentiefe / 2 + LINIEN_RAND + s.spur * SPUR, boegen: kreuzungsstellen(s, ebene, BOGEN / maszstab) });
    }
  });

  const doppelt = new Set(teil.flatMap((g) => (g.zweite ? g.personen : [])));
  // Mit zwei Elternpaaren kann jemand auch dreimal dastehen.
  const beiDenEltern = new Map<Gruppe, string>();
  for (const g of teil) {
    if (!g.zweite) continue;
    const id = g.personen[0]!;
    const da = [...beiDenEltern.keys()].filter((a) => a.personen[0] === id).length;
    beiDenEltern.set(g, `${id} bei den Eltern${da ? ` ${da + 1}` : ""}`);
  }
  const ersteBeiDenEltern = new Map([...beiDenEltern].reverse().map(([g, schluessel]) => [g.personen[0]!, schluessel]));
  for (const g of teil) {
    const hier = yVon[g.ebene]!;
    const { stapel } = g;
    const inSpalte = ([quer, lage]: Punkt): Stelle => stelle(g.x + g.breite / 2 + (g.gespiegelt ? -quer : quer), hier + lage * kastentiefe);
    const spalte = stapel && g.personen.length > 1 && { fuss: aufsBild(richtung, inSpalte([0, stapel.tiefe])) };
    for (const [reihe, id] of g.personen.entries()) {
      kaesten.push({
        schluessel: beiDenEltern.get(g) ?? id,
        personId: id,
        ...aufsBild(richtung, stapel ? inSpalte([0, stapel.lagen.get(id)!]) : stelle(personX(g, id), hier)),
        mehr: [],
        ...(spalte && { spalte: { reihe, ...spalte } }),
        ...(doppelt.has(id) && { doppelt: g.zweite ? { hier: "eltern", andere: id } : { hier: g.personen.length > 1 ? "partner" : "eltern", andere: ersteBeiDenEltern.get(id)! } }),
      });
    }
    if (g.zweite) continue;
    const familien = new Set(g.personen.flatMap((id) => familienVon(baum, baum.personen[id]!)));
    for (const f of familien) {
      const [a, b] = partnerIds(f).filter((id) => g.personen.includes(id));
      if (!a || !b) continue;
      const art = paarart(baum, f, gast);
      const ausgang = stapel?.familien.get(f.id);
      if (stapel) {
        const pfad = ausgang?.klammer ?? [[0, stapel.lagen.get(a)!], [0, stapel.lagen.get(b)!]];
        linien.push({
          schluessel: `paar_${f.id}`,
          pfad: linienzug(richtung, pfad.map(inSpalte)),
          art,
          familieId: f.id,
          ...(ausgang?.einfach && { einfach: true }),
          ...(art !== "paar" && ausgang?.zeichen && {
            zeichen: { ...aufsBild(richtung, inSpalte(ausgang.zeichen)), familieId: f.id, fuss: aufsBild(richtung, inSpalte([ausgang.weg.at(-1)?.[0] ?? ausgang.zeichen[0], stapel.tiefe])) },
          }),
        });
        continue;
      }
      // Neben dem, der nur diese eine Ehe hat; beim anderen wäre unklar, welche gemeint ist.
      const [innen, aussen] =
        baum.personen[a]!.familienIds.length < baum.personen[b]!.familienIds.length ? [b, a] : [a, b];
      const x = personX(g, aussen) + (Math.sign(personX(g, innen) - personX(g, aussen)) * SCHRITT) / 2;
      linien.push({
        schluessel: `paar_${f.id}`,
        pfad: linienzug(richtung, [stelle(personX(g, a), hier), stelle(personX(g, b), hier)]),
        art,
        familieId: f.id,
        ...(art !== "paar" && { zeichen: { ...aufsBild(richtung, stelle(x, hier)), familieId: f.id } }),
      });
    }
    for (const v of g.kinder) {
      const { knick, boegen } = knickVon.get(v.familie.id)!;
      const [von, bis] = [familienX(v), kindX(v)];
      const kind = baum.personen[v.kind]!;
      const lage = v.zu.stapel?.lagen.get(v.kind) ?? 0;
      const [kindquer, kindtief] = stelle(lage ? kindX(v) : personX(v.zu, v.kind), yVon[v.zu.ebene]!);
      linien.push({
        schluessel: `kind_${v.familie.id}_${v.kind}`,
        pfad: linienzug(richtung, [
          ...(stapel ? stapel.familien.get(v.familie.id)!.weg.map(inSpalte) : [stelle(von, hier)]),
          stelle(von, knick),
          ...boegenZwischen(von, bis, boegen).flatMap(([a, b]) => [stelle(a, knick), { ueber: stelle((a + b) / 2, knick - 2 * BOGEN), bis: stelle(b, knick) }]),
          stelle(bis, knick),
          stelle(bis, yVon[v.zu.ebene]! + lage * kastentiefe),
          ...(lage ? [stelle(personX(v.zu, v.kind), yVon[v.zu.ebene]! + lage * kastentiefe)] : []),
        ]),
        art: "kind",
        familieId: v.familie.id,
        kindId: v.kind,
        ...kennzeichne(richtung, KLEINER_KASTEN, [kindquer, kindtief], lage ? 0 : endeVon(v), kind, v.paar.flatMap((id) => baum.personen[id] ?? [])),
      });
    }
  }
}
