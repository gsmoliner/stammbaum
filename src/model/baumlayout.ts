import { calculateTree } from "family-chart";
import { alleElternVon, alleKinderVon, elternVon, familienVon, paarart, partnerIn, partnerIds, type Paarart } from "@/model/abfragen";
import { fehlendeEltern } from "@/model/bearbeiten";
import { elternpaare, endeVersatz, kennzeichne, reiheEltern, type Ende, type Schild } from "@/model/elternlinien";
import { planeGeschwister, stelleGeschwister, type Geschwisterplan, type Klappe } from "@/model/geschwister";
import { ohneKreise } from "@/model/kreise";
import { aufsBild, istLiegend, linienzug, rahmenUm, type Richtung } from "@/model/richtung";
import { ordneInSpalten } from "@/model/spaltenbaum";
import type { Familie, Geschlecht, Stammbaum } from "@/model/typen";

export const KASTEN = { breite: 196, hoehe: 124 };
/** Von Mitte zu Mitte: zwischen Partnern und Geschwistern, und von einer Generation zur nächsten. */
export const abstaende = (richtung: Richtung) => (istLiegend(richtung) ? { quer: 172, tief: 276 } : { quer: 252, tief: 200 });

export interface Kasten {
  schluessel: string;
  x: number;
  y: number;
  personId: string;
  /** Leeres Feld zum Ergänzen eines Elternteils von `personId`. */
  fehlt?: "vater" | "mutter";
  /** Wer von den Angehörigen in diesem Ausschnitt nicht zu sehen ist, und in welcher Richtung er stünde. */
  mehr: { wer: "eltern" | "kinder" | "partner"; x: number; y: number }[];
  /** Hier lassen sich Geschwister oder Partner und Kinder ein- und ausblenden; Lage wie bei `mehr`, `wohin`: dort erscheinen sie. */
  klappe?: { was: Klappe; offen: boolean; x: number; y: number; wohin: { x: number; y: number } };
  /** Hier endet das Bild, obwohl die Eltern eingetragen sind. */
  weiter?: boolean;
  /** Steht im ganzen Stammbaum zweimal da: bei wem hier, und der Schlüssel des anderen Kästchens. */
  doppelt?: { hier: "eltern" | "partner"; andere: string };
  /** Partner übereinander: das wievielte Kästchen der Spalte ab den Vorfahren, und wo das letzte steht. */
  spalte?: { reihe: number; fuss: { x: number; y: number } };
}

export interface Linie {
  schluessel: string;
  pfad: string;
  art: Paarart | "kind" | "offen";
  /** Gleich gezeichnet wie zu den anderen Partnern daneben; die Art zeigt nur das Zeichen. */
  einfach?: true;
  /** Nur im ganzen Stammbaum: zu welcher Familie sie gehört, und zu welchem Kind sie führt. */
  familieId?: string;
  kindId?: string;
  /** Stelle für das Zeichen des Paares, in der Lücke neben einem der beiden. */
  zeichen?: { x: number; y: number; familieId: string; /** Partner übereinander: über dieser Stelle am Ende der Spalte beginnt die Linie zu den Kindern. */ fuss?: { x: number; y: number } };
  /** Zu Adoptiv-, Stief- oder Pflegeeltern, oder es ist offen, ob sie leiblich sind. */
  gestrichelt?: true;
  schild?: Schild;
}

export interface Baumbild {
  kaesten: Kasten[];
  linien: Linie[];
  rahmen: { x: number; y: number; breite: number; hoehe: number };
  /** Lage der Person, um die herum gezeichnet wird. */
  mitte: { x: number; y: number };
}

interface Optionen {
  mitPartnern: boolean;
  /** Ohne die leeren Felder zum Hinzufügen von Eltern. */
  nurLesen?: boolean;
  /** Für Gäste: Paare Lebender ohne sichtbare Heirat neutral zeichnen. */
  gast?: boolean;
  /** Personen, die erst vorgeschlagen sind: gestrichelte Linien, keine leeren Felder darüber. */
  offene?: { has(id: string): boolean };
  richtung?: Richtung;
  /** Partner in einer Spalte statt nebeneinander; liegend stehen sie ohnehin so. */
  uebereinander?: boolean;
  vorfahren?: number;
  /** Personen, bei denen es über `vorfahren` hinaus weitergeht. */
  aufgeklappt?: readonly string[];
  nachkommen?: number;
  /** Mit Geschwistern der mittleren Person; darin, was aufgeklappt ist (`klappschluessel`). */
  geschwister?: ReadonlySet<string>;
  /** Wer Vorschläge für fehlende Eltern hat: Dort steht das leere Feld auch weiter weg von der Mitte. */
  mitVorschlag?: ReadonlySet<string>;
}

/** So viele Generationen kommen je Klick auf „weitere Vorfahren“ dazu. */
const WEITERE = 2;

export type Knoten = ReturnType<typeof calculateTree>["data"][number];

/**
 * family-chart berechnet nur die Positionen; Kästchen und Linien zeichnet die App selbst.
 * So bleiben Schriftgröße, Tastaturbedienung und Farben in unserer Hand.
 */
export function berechneBaum(
  eingetragen: Stammbaum,
  mitteId: string,
  { mitPartnern, nurLesen, gast = nurLesen, offene, richtung = "runter", uebereinander, vorfahren = 3, aufgeklappt = [], nachkommen = 3, geschwister, mitVorschlag }: Optionen,
): Baumbild {
  const baum = ohneKreise(eingetragen);
  const { quer, tief } = abstaende(richtung);
  const offen = reichweite(baum, mitteId, vorfahren, aufgeklappt);
  const vorgeschlagen = (id: string) => !nurLesen && !!mitVorschlag?.has(id);
  const endet = (id: string) => offen.get(id) === 0 && (vorgeschlagen(id) || alleElternVon(baum, baum.personen[id]!).length > 0);
  const daten = Object.values(baum.personen).map((p) => {
    const familien = familienVon(baum, p);
    return {
      id: p.id,
      data: { gender: zuBuchstabe(p.geschlecht) },
      rels: {
        parents: endet(p.id) ? [] : elternVon(baum, p).map((e) => e.id),
        spouses: mitPartnern ? familien.flatMap((f) => partnerIn(baum, f, p)?.id ?? []) : [],
        children: [...new Set(familien.flatMap((f) => alleKinderVon(baum, f).map((k) => k.id)))],
      },
    };
  });

  const nachId = new Map(daten.map((d) => [d.id, d]));
  const platzhalter = new Map<string, { personId: string; fehlt: "vater" | "mutter" }>();
  const mitte = baum.personen[mitteId];
  if (!mitte) throw new Error("Person fehlt");
  // Leere Felder nur nahe der Mitte und bei Vorschlägen, sonst wird das Bild unruhig.
  const mitFeldern = new Set([mitte, ...elternVon(baum, mitte), ...[...offen.keys()].filter(vorgeschlagen).map((id) => baum.personen[id]!)]);
  for (const person of nurLesen ? [] : mitFeldern) {
    if (endet(person.id) || offene?.has(person.id)) continue;
    for (const fehlt of fehlendeEltern(baum, person)) {
      const id = `offen_${person.id}_${fehlt}`;
      platzhalter.set(id, { personId: person.id, fehlt });
      const eltern = nachId.get(person.id)!.rels.parents;
      if (fehlt === "vater") eltern.unshift(id);
      else eltern.push(id);
      daten.push({
        id,
        data: { gender: fehlt === "vater" ? "M" : "F" },
        rels: { parents: [], spouses: [], children: [person.id] },
      });
    }
  }

  for (const p of Object.values(baum.personen)) {
    const { rels } = nachId.get(p.id)!;
    if (!p.weitereElternFamilieId || endet(p.id)) continue;
    rels.parents = reiheEltern(baum, p, rels.parents);
    // family-chart dreht die Reihe um, wenn sie mit einer Frau beginnt; so bleibt sie, wie sie ist.
    if (nachId.get(rels.parents[0]!)?.data.gender === "F" && nachId.get(rels.parents.at(-1)!)?.data.gender === "F") rels.parents.reverse();
  }

  const knoten: Knoten[] = calculateTree(daten, {
    main_id: mitteId,
    node_separation: quer,
    level_separation: tief,
    single_parent_empty_card: false,
    // Wo Schluss ist, sagt meist `endet`; die Zahl gilt, wo jemand durch Ahnenschwund auf zwei Wegen vorkommt.
    ancestry_depth: vorfahren + aufgeklappt.length * WEITERE,
    progeny_depth: nachkommen,
  }).data;

  const istOffen = (id: string) => platzhalter.has(id) || !!offene?.has(id);
  const mittlerer = knoten.find((k) => k.data.id === mitteId)!;
  const plan = geschwister && planeGeschwister(baum, knoten, mittlerer, geschwister, mitPartnern, (id) => platzhalter.has(id));
  const spalten = uebereinander && !istLiegend(richtung) ? ordneInSpalten(baum, !!gast, richtung, mittlerer, istOffen, plan) : undefined;
  if (!spalten) {
    for (const k of knoten) if (k.spouses?.length === 2) stelleInDieMitte(k);
    if (plan) stelleGeschwister(plan, knoten, mittlerer, quer, tief);
  }
  const daneben = new Set([...(plan?.neben.values() ?? [])].flatMap(({ links, rechts }) => [...links, ...rechts]).map((g) => g.knoten));
  knoten.push(...(plan?.dazu ?? []));

  // Dieselbe Person kann mehrfach vorkommen (Ahnenschwund), daher Reihenfolge in den Schlüssel.
  const schluessel = new Map(knoten.map((k, i) => [k, `${k.data.id}_${i}`]));
  const sichtbar = new Set(knoten.map((k) => k.data.id));
  const kaesten = knoten.map((k): Kasten => {
    const leer = platzhalter.get(k.data.id);
    const d = nachId.get(k.data.id);
    const partner = d ? familienVon(baum, baum.personen[d.id]!).map((f) => partnerIn(baum, f, baum.personen[d.id]!)?.id) : [];
    const fehlt = (ids: (string | undefined)[]) => ids.some((id) => id !== undefined && !sichtbar.has(id));
    const weiter = !!d && (k.is_ancestry || d.id === mitteId) && endet(d.id);
    const neben = k.coparent ?? k.spouses?.[0] ?? k.spouse;
    const platz = spalten?.plaetze.get(k);
    const mehr: Kasten["mehr"] = [];
    // Am Rand der Vorfahren steht statt des Pfeils „weitere Vorfahren“.
    if (d && !weiter && fehlt(alleElternVon(baum, baum.personen[d.id]!).map((e) => e.id))) mehr.push({ wer: "eltern", ...((platz && platz.reihe > 0) || daneben.has(k) ? aufsBild(richtung, [0.93, -0.5]) : aufsBild(richtung, [0, -1])) });
    const unten = platz && !platz.letztes ? aufsBild(richtung, [0.93, 0.5]) : aufsBild(richtung, [0, 1]);
    const klappe = plan?.klappen.get(k);
    // Was sich hier aufklappen lässt, braucht keinen Pfeil, der die Person in die Mitte rückt.
    const klappbar = klappe?.was === "familie" && !klappe.offen;
    if (d && !klappbar && fehlt(d.rels.children)) mehr.push({ wer: "kinder", ...unten });
    // Auf der freien Seite, nicht über dem Zeichen des Paares.
    if (mitPartnern && !klappbar && fehlt(partner)) mehr.push({ wer: "partner", ...aufsBild(richtung, [platz || (neben && neben.x > k.x) ? -1 : 1, 0]) });
    return {
      schluessel: schluessel.get(k)!,
      ...aufsBild(richtung, platz?.stelle ?? [k.x, k.y]),
      personId: leer?.personId ?? k.data.id,
      ...(leer && { fehlt: leer.fehlt }),
      mehr,
      ...(weiter && { weiter }),
      // In einer Spalte laufen rechts die Linien von den Eltern vorbei.
      ...(klappe && {
        klappe: {
          was: klappe.was,
          offen: klappe.offen,
          ...(klappe.was === "familie" ? unten : aufsBild(richtung, [platz ? -0.93 : klappe.seite * 0.93, platz?.reihe ? (platz.letztes ? 0.9 : 0.6) : -0.93])),
          wohin: aufsBild(richtung, klappe.was === "familie" ? [0, 1] : [klappe.seite, 0]),
        },
      }),
      ...(platz && !platz.allein && { spalte: { reihe: platz.reihe, fuss: aufsBild(richtung, platz.fuss) } }),
    };
  });

  const { x, y } = kaesten.find((k) => k.personId === mitteId && !k.fehlt)!;
  const linien = spalten ? spalten.linien((k) => schluessel.get(k)!) : zeichneLinien(baum, !!gast, richtung, knoten, (k) => schluessel.get(k)!, istOffen, plan);
  return {
    kaesten,
    mitte: { x, y },
    linien,
    // Platz für „+ Kind“ bei der mittleren Person und am Rand der Vorfahren für „+ Vater“ oder „weitere Vorfahren“.
    rahmen: rahmenUm(
      [
        ...kaesten,
        ...(nurLesen ? [] : [neben(richtung, { x, y }, 150, 62)]),
        ...weitereVorfahren(kaesten, richtung).map(({ stelle }) => stelle),
        ...kaesten.filter((k) => k.weiter || (!nurLesen && !k.fehlt)).map((k) => neben(richtung, k, k.weiter ? -225 : -115, -56)),
      ],
      KASTEN,
      linien.map((l) => l.pfad),
    ),
  };
}

/**
 * Wo „weitere Vorfahren“ steht: vor dem Kästchen, bei Partnern übereinander vor der ganzen Spalte, für jeden eine Zeile.
 * `mitName`: Dann muss dabeistehen, wessen Vorfahren es sind.
 */
export function weitereVorfahren(kaesten: Kasten[], richtung: Richtung): { kasten: Kasten; stelle: { x: number; y: number }; mitName: boolean }[] {
  const zeilen = new Map<string, number>();
  return kaesten.filter((k) => k.weiter).map((kasten) => {
    const davor = istLiegend(richtung) ? KASTEN.breite / 2 + 112 : KASTEN.hoehe / 2 + 25;
    if (!kasten.spalte) return { kasten, stelle: ab(richtung, kasten, -davor), mitName: false };
    const { x, y } = kasten.spalte.fuss;
    const schluessel = `${x} ${y}`;
    const zeile = zeilen.get(schluessel) ?? 0;
    zeilen.set(schluessel, zeile + 1);
    const kopf = kaesten.find((k) => k.spalte?.reihe === 0 && k.spalte.fuss.x === x && k.spalte.fuss.y === y)!;
    return { kasten, stelle: ab(richtung, kopf, -davor - zeile * 48), mitName: true };
  });
}

/** Stelle vor einem Kästchen: mit `tief` über null auf der Seite der Nachkommen, darunter auf der der Vorfahren. */
export function ab(richtung: Richtung, von: { x: number; y: number }, tief: number): { x: number; y: number } {
  const v = aufsBild(richtung, [0, tief]);
  return { x: von.x + v.x, y: von.y + v.y };
}

/** Wie viele Generationen es bei jedem Vorfahren noch weitergeht. Bei Ahnenschwund zählt der längere Weg. */
function reichweite(baum: Stammbaum, mitteId: string, vorfahren: number, aufgeklappt: readonly string[]): Map<string, number> {
  const weit = new Map<string, number>();
  const gehe = (id: string, rest: number) => {
    const r = rest === 0 && aufgeklappt.includes(id) ? WEITERE : rest;
    if ((weit.get(id) ?? -1) >= r) return;
    weit.set(id, r);
    if (r > 0) for (const e of alleElternVon(baum, baum.personen[id]!)) gehe(e.id, r - 1);
  };
  gehe(mitteId, vorfahren);
  return weit;
}

function neben(richtung: Richtung, { x, y }: { x: number; y: number }, liegend: number, stehend: number) {
  const v = aufsBild(richtung, [0, istLiegend(richtung) ? liegend : stehend]);
  return { x: x + v.x, y: y + v.y };
}

function zuBuchstabe(g: Geschlecht): "M" | "F" {
  return g === "w" ? "F" : "M";
}

/**
 * family-chart reiht zwei Partner nebeneinander auf dieselbe Seite; die zweite Paarlinie liefe dann hinter dem
 * ersten Partner durch. Mit der Person in der Mitte steht jeder Partner direkt daneben.
 */
function stelleInDieMitte(k: Knoten) {
  const erster = k.spouses![0]!;
  [k.x, erster.x] = [erster.x, k.x];
}

function zeichneLinien(
  baum: Stammbaum,
  gast: boolean,
  richtung: Richtung,
  knoten: Knoten[],
  schluessel: (k: Knoten) => string,
  istOffen: (id: string) => boolean,
  plan?: Geschwisterplan,
): Linie[] {
  const { quer, tief } = abstaende(richtung);
  const linien: Linie[] = [];
  const paarlinie = (a: Knoten, b: Knoten) => {
    const familie = familieVon(baum, a.data.id, b.data.id);
    const art = istOffen(a.data.id) || istOffen(b.data.id) ? "offen" : familie ? paarart(baum, familie, gast) : "paar";
    linien.push({
      schluessel: `paar_${schluessel(a)}_${schluessel(b)}`,
      pfad: linienzug(richtung, [[a.x, a.y], [b.x, a.y]]),
      art,
      ...(familie && art !== "offen" && art !== "paar" && {
        zeichen: { ...aufsBild(richtung, [b.x + (Math.sign(a.x - b.x) * quer) / 2, b.y]), familieId: familie.id },
      }),
    });
  };
  /** Je Elternpaar eine Linie; bei zweien enden sie nebeneinander. */
  const kindlinien = (kind: Knoten, y: number, paare: { eltern: Knoten[]; versatz: number; offen: boolean }[]) => {
    const person = baum.personen[kind.data.id]!;
    const mitX = paare.map((p) => ({ ...p, x: (p.eltern[0]!.x + p.eltern.at(-1)!.x) / 2 })).sort((a, b) => a.x - b.x);
    // Nur eines der beiden Paare ist im Bild: Der Platz daneben gehört dem Pfeil zum anderen.
    const zwei = mitX.length > 1 || elternpaare(baum, person).length > 1;
    mitX.forEach(({ eltern, versatz, offen, x }, i) => {
      const ende: Ende = !zwei ? 0 : mitX.length > 1 ? (i ? 1 : -1) : x > kind.x ? 1 : -1;
      const bis = kind.x + ende * endeVersatz(richtung);
      // Steht das Kind neben beiden Paaren, läge sonst die Linie des einen auf der des anderen.
      const tiefer = mitX.length > 1 && (i ? mitX[0]!.x > kind.x : mitX[1]!.x < kind.x) ? 14 : 0;
      const knick = kind.y - tief / 2 + versatz + tiefer;
      linien.push({
        schluessel: `kind_${schluessel(kind)}_${x}`,
        pfad: linienzug(richtung, [[x, y], [x, knick], [bis, knick], [bis, kind.y]]),
        art: offen ? "offen" : "kind",
        ...(!offen && kennzeichne(richtung, KASTEN, [kind.x, kind.y], ende, person, eltern.flatMap((e) => baum.personen[e.data.id] ?? []))),
      });
    });
  };

  for (const k of knoten) {
    k.spouses?.forEach((s) => paarlinie(k, s));
    if (k.parents?.length) {
      const person = baum.personen[k.data.id]!;
      const zweites = baum.familien[person.weitereElternFamilieId ?? ""];
      const erstes = elternVon(baum, person).map((e) => e.id);
      const imZweiten = (e: Knoten) => !!zweites && partnerIds(zweites).includes(e.data.id);
      // Leere Felder ergänzen das erste Paar.
      const paare = [k.parents.filter((e) => erstes.includes(e.data.id) || !imZweiten(e)), k.parents.filter(imZweiten)].filter((p) => p.length);
      for (const [a, b] of paare.map((p) => [...p].sort((x, y) => x.x - y.x))) if (a && b) paarlinie(a, b);
      kindlinien(k, k.parents[0]!.y, paare.map((eltern) => ({ eltern, versatz: 0, offen: istOffen(k.data.id) || eltern.every((e) => istOffen(e.data.id)) })));
    }
    for (const kind of k.children ?? []) {
      const familien = elternpaare(baum, baum.personen[kind.data.id]!).filter((f) => partnerIds(f).includes(k.data.id));
      kindlinien(kind, k.y, familien.map((f) => {
        const nr = k.spouses?.findIndex((s) => partnerIds(f).includes(s.data.id)) ?? -1;
        const partner = k.spouses?.[nr];
        // Kinder verschiedener Partner auf verschiedener Höhe, damit sich ihre Linien nicht überdecken.
        return { eltern: partner ? [k, partner] : [k], versatz: nr > 0 ? 12 * nr : 0, offen: istOffen(kind.data.id) };
      }));
    }
  }
  for (const [k, { links, rechts }] of plan?.neben ?? []) {
    const einzeln = new Map<Knoten, number>();
    for (const { knoten: g, paare } of [...links, ...rechts]) {
      if (!paare.length) {
        // Von den Eltern ist niemand bekannt: Eine Klammer zeigt, dass sie zusammengehören.
        const knick = k.y - tief / 2;
        linien.push({ schluessel: `kind_${schluessel(g)}`, pfad: linienzug(richtung, [[k.x, k.y], [k.x, knick], [g.x, knick], [g.x, g.y]]), art: istOffen(g.data.id) ? "offen" : "kind" });
        continue;
      }
      kindlinien(g, paare[0]![0]!.y, paare.map((eltern) => {
        // Halbgeschwister kommen von einem Elternteil allein, auf eigener Höhe über der Linie des Paares.
        const [allein] = eltern;
        const halb = eltern.length === 1 && (k.parents?.length ?? 0) > 1;
        if (halb && !einzeln.has(allein!)) einzeln.set(allein!, einzeln.size + 1);
        return { eltern, versatz: halb ? -14 * einzeln.get(allein!)! : 0, offen: istOffen(g.data.id) || eltern.every((e) => istOffen(e.data.id)) };
      }));
    }
  }
  return linien;
}

/** Stehen zwei mehrfach zusammen im Bestand, gilt die Familie, die mehr über sie sagt. */
export function familieVon(baum: Stammbaum, a: string, b: string): Familie | undefined {
  const gemeinsame = Object.values(baum.familien).filter((f) => {
    const ids = partnerIds(f);
    return ids.includes(a) && ids.includes(b);
  });
  return (["getrennt", "ehe"] as const).map((art) => gemeinsame.find((f) => paarart(baum, f) === art)).find(Boolean) ?? gemeinsame[0];
}
