/**
 * Leseauftrag und Antwort für „Eintrag vorlesen lassen“. Ohne Einfuhren, weil auch functions/api/lesen das hier braucht.
 * Ablauf und Aufbau: docs/datenmodell.md, „Leseaufträge“.
 */
export interface Auftrag {
  v: 1;
  personId: string;
  /** Was über die Person schon bekannt ist, nur zum Vergleichen beim Lesen. */
  bekannt: string[];
  link?: string;
  zeit: string;
}

export interface Lebensangabe {
  datum?: string;
  ort?: string;
  paten?: string;
}

export interface Leseangaben {
  geburt?: Lebensangabe;
  taufe?: Lebensangabe;
  tod?: Lebensangabe;
  begraebnis?: Lebensangabe;
  beruf?: string;
  religion?: string;
  wohnort?: string;
}

export interface Elternteil {
  vorname: string;
  nachname: string;
  beruf?: string;
}

export const FELDARTEN = ["person", "vater", "mutter", "grosseltern", "nachtrag", "anderes"] as const;

/** Rechteck im Foto: links, oben, rechts, unten in Tausendsteln der Breite und Höhe. */
export type Flaeche = [number, number, number, number];

/** Ein nummeriertes Feld im Foto: was dort steht. */
export interface Lesefeld {
  /** Bestimmt nur die Farbe. */
  art: (typeof FELDARTEN)[number];
  titel: string;
  text: string;
  /** Mehrere, wenn sich eine Stelle nicht mit einem Rechteck fassen lässt. */
  flaechen: Flaeche[];
  /** Welche Angaben hier stehen, benannt wie bei `unsicher`. */
  zu?: string[];
}

export interface Lesung {
  v: 1;
  /** `false`, wenn auf dem Bild nichts zu entziffern war; `hinweis` sagt dann, warum. */
  lesbar: boolean;
  /** Etwa „Taufbuch Musterdorf 1868, Nr. 7“. */
  titel?: string;
  /** Der Eintrag in heutigem Deutsch. */
  text?: string;
  /** Buchstabengetreu, Unleserliches als […]. */
  abschrift?: string;
  hinweis?: string;
  angaben?: Leseangaben;
  heirat?: { datum?: string; ort?: string; mit?: string };
  vater?: Elternteil;
  mutter?: Elternteil;
  /** Schlecht lesbare Angaben, etwa „geburt.datum“, „beruf“, „vater“. */
  unsicher?: string[];
  felder?: Lesefeld[];
}

export interface Leseauftrag {
  id: string;
  auftrag: Auftrag;
  lesung?: Lesung;
}

export class UngueltigeLesung extends Error {
  override name = "UngueltigeLesung";
}

const KURZ = 300;
const LANG = 6000;
const FELDER = 20;
const FLAECHEN = 6;
const LEBENSEREIGNISSE = ["geburt", "taufe", "tod", "begraebnis"] as const;
/** Der Stammbaum nähme auch Freitext, aber der käme hier nur aus einem Lesefehler. */
const DATUM = /^((um|vor|nach) )?((\d{1,2}\.)?\d{1,2}\.)?\d{4}$/;

type Objekt = Record<string, unknown>;

/** Nimmt nur Bekanntes an. Der Fehlertext hilft beim Berichtigen und nennt nie den Inhalt. */
export function liesLesung(roh: unknown): Lesung {
  const fehler = (text: string) => new UngueltigeLesung(text);
  const objekt = (w: unknown, feld: string): Objekt | undefined => {
    if (w === undefined || w === null) return undefined;
    if (typeof w !== "object" || Array.isArray(w)) throw fehler(`${feld}: Objekt erwartet`);
    return w as Objekt;
  };
  const text = (w: unknown, feld: string, n = KURZ): string | undefined => {
    if (w === undefined || w === null) return undefined;
    if (typeof w !== "string") throw fehler(`${feld}: Text erwartet`);
    if (w.length > n) throw fehler(`${feld}: höchstens ${n} Zeichen`);
    return w.trim() || undefined;
  };
  const datum = (w: unknown, feld: string) => {
    const t = text(w, feld);
    if (t && !DATUM.test(t)) throw fehler(`${feld}: Datum wie 14.3.1868, 3.1868, 1868 oder „um 1868“ erwartet`);
    return t;
  };
  /** Ohne leere Felder; `undefined`, wenn nichts übrig bleibt. */
  const ohneLeere = <T extends object>(o: T): T | undefined => {
    const da = Object.entries(o).filter(([, w]) => w !== undefined);
    return da.length ? (Object.fromEntries(da) as T) : undefined;
  };

  const liste = (w: unknown, feld: string, n: number): unknown[] => {
    if (w === undefined || w === null) return [];
    if (!Array.isArray(w)) throw fehler(`${feld}: Liste erwartet`);
    if (w.length > n) throw fehler(`${feld}: höchstens ${n}`);
    return w;
  };

  const o = objekt(roh, "Antwort");
  if (!o || o.v !== 1) throw fehler("v: 1 erwartet");
  if (typeof o.lesbar !== "boolean") throw fehler("lesbar: true oder false erwartet");
  const kopf = { titel: text(o.titel, "titel"), text: text(o.text, "text", LANG), abschrift: text(o.abschrift, "abschrift", LANG), hinweis: text(o.hinweis, "hinweis", 1000) };
  if (!o.lesbar) {
    if (!kopf.hinweis) throw fehler("hinweis: fehlt, obwohl nichts lesbar war");
    return { v: 1, lesbar: false, hinweis: kopf.hinweis };
  }
  if (!kopf.text) throw fehler("text: fehlt");

  const a = objekt(o.angaben, "angaben") ?? {};
  const ereignisse = Object.fromEntries(LEBENSEREIGNISSE.map((art) => {
    const e = objekt(a[art], art) ?? {};
    return [art, ohneLeere({ datum: datum(e.datum, `${art}.datum`), ort: text(e.ort, `${art}.ort`), ...(art === "taufe" && { paten: text(e.paten, "taufe.paten") }) })];
  }));
  const eltern = (feld: "vater" | "mutter"): Elternteil | undefined => {
    const e = objekt(o[feld], feld);
    if (!e) return undefined;
    const [vorname = "", nachname = ""] = [text(e.vorname, `${feld}.vorname`), text(e.nachname, `${feld}.nachname`)];
    const beruf = text(e.beruf, `${feld}.beruf`);
    return vorname || nachname ? { vorname, nachname, ...(beruf && { beruf }) } : undefined;
  };
  const h = objekt(o.heirat, "heirat") ?? {};
  if (o.unsicher !== undefined && !Array.isArray(o.unsicher)) throw fehler("unsicher: Liste erwartet");
  const unsicher = ((o.unsicher as unknown[] | undefined) ?? []).slice(0, 30).flatMap((u) => text(u, "unsicher", 40) ?? []);
  const felder = liste(o.felder, "felder", FELDER).map((roh, i): Lesefeld => {
    const wo = `felder[${i}]`;
    const f = objekt(roh, wo) ?? {};
    const [titel, inhalt] = [text(f.titel, `${wo}.titel`, 40), text(f.text, `${wo}.text`, 1000)];
    if (!titel || !inhalt) throw fehler(`${wo}: titel und text nötig`);
    const flaechen = liste(f.flaechen, `${wo}.flaechen`, FLAECHEN).map((r): Flaeche => {
      const [l, ob, re, u] = Array.isArray(r) && r.length === 4 && r.every((n) => typeof n === "number" && n >= 0 && n <= 1000) ? (r as Flaeche) : [0, 0, 0, 0];
      if (l >= re || ob >= u) throw fehler(`${wo}.flaechen: [links, oben, rechts, unten] in Tausendsteln von 0 bis 1000 erwartet`);
      return [l, ob, re, u];
    });
    if (!flaechen.length) throw fehler(`${wo}.flaechen: fehlt`);
    const zu = liste(f.zu, `${wo}.zu`, 20).flatMap((z) => text(z, `${wo}.zu`, 40) ?? []);
    const art = f.art === undefined ? "anderes" : FELDARTEN.find((a) => a === f.art);
    if (!art) throw fehler(`${wo}.art: ${FELDARTEN.join(", ")} erwartet`);
    return { art, titel, text: inhalt, flaechen, ...(zu.length && { zu }) };
  });
  return ohneLeere({
    v: 1 as const,
    lesbar: true,
    ...kopf,
    angaben: ohneLeere({ ...ereignisse, beruf: text(a.beruf, "beruf"), religion: text(a.religion, "religion"), wohnort: text(a.wohnort, "wohnort") }) as Leseangaben | undefined,
    heirat: ohneLeere({ datum: datum(h.datum, "heirat.datum"), ort: text(h.ort, "heirat.ort"), mit: text(h.mit, "heirat.mit") }),
    vater: eltern("vater"),
    mutter: eltern("mutter"),
    unsicher: unsicher.length ? unsicher : undefined,
    felder: felder.length ? felder : undefined,
  })!;
}

/** An welcher Stelle der Liste das Feld zu einer Angabe steht. „taufe“ gilt auch für „taufe.datum“. */
export function feldZu(felder: Lesefeld[], angabe: string): number | undefined {
  const mit = (name: string) => felder.findIndex((f) => f.zu?.includes(name));
  const genau = mit(angabe);
  const stelle = genau >= 0 ? genau : mit(angabe.split(".")[0]!);
  return stelle >= 0 ? stelle : undefined;
}
