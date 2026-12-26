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
  return ohneLeere({
    v: 1 as const,
    lesbar: true,
    ...kopf,
    angaben: ohneLeere({ ...ereignisse, beruf: text(a.beruf, "beruf"), religion: text(a.religion, "religion"), wohnort: text(a.wohnort, "wohnort") }) as Leseangaben | undefined,
    heirat: ohneLeere({ datum: datum(h.datum, "heirat.datum"), ort: text(h.ort, "heirat.ort"), mit: text(h.mit, "heirat.mit") }),
    vater: eltern("vater"),
    mutter: eltern("mutter"),
    unsicher: unsicher.length ? unsicher : undefined,
  })!;
}
