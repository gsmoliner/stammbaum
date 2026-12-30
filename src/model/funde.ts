import { elternVon, ereignis, familienVon, kurzName, lebensjahre, lebtVielleicht, partnerIds, partnerIn } from "@/model/abfragen";
import { aendereFamilie, fehlendeEltern, neueId, neuePerson, speicherePerson, verknuepfe, verknuepfeGeschwister, type Urheber } from "@/model/bearbeiten";
import { leseDatum, sortierwert, zeigeDatum } from "@/model/datum";
import { trageEin, type Ziel } from "@/model/ergaenzung";
import { istKirchenbuch, mitKirchenbuch } from "@/model/kirchenbuch";
import { ergaebeKreis } from "@/model/kreise";
import { alleNachnamen, mitHeiratsnamen, ohneZusatz } from "@/model/namen";
import { aehnliche, LEERE_PERSON, ROLLEN, vorschlagNochJemand, type NochJemand, type Rolle } from "@/model/nochjemand";
import { liesLesung, UngueltigeLesung, type Lesung } from "@/model/lesung";
import { gleicherVorname, vereinfache } from "@/model/suche";
import type { Datum, EreignisArt, Familie, Geschlecht, Person, Stammbaum } from "@/model/typen";

/**
 * Funde aus einer Recherche, die der Nutzer einzeln sichtet. Sie liegen getrennt vom Stammbaum (`funde.json`), damit dort
 * nichts Ungeprüftes steht. Aufbau der Datei: docs/datenmodell.md, „Funde“.
 */
export const SICHERHEIT = { sicher: "Sicher", wahrscheinlich: "Wahrscheinlich", unsicher: "Unsicher" } as const;
export type Sicherheit = keyof typeof SICHERHEIT;

/** Jemand, der schon im Stammbaum steht. Dient nur zum Wiederfinden und wird nie übernommen. */
export interface Bekannt {
  gedcomId?: string;
  vorname: string;
  nachname: string;
  geburtsname?: string;
  geschlecht: Geschlecht;
  geburt?: string;
  tod?: string;
}

interface Angabe {
  datum?: string;
  ort?: string;
  paten?: string;
}

const EREIGNISSE = {
  geburt: ["Geburtsdatum", "Geburtsort"],
  taufe: ["Taufdatum", "Taufort"],
  tod: ["Sterbedatum", "Sterbeort"],
  begraebnis: ["Begräbnisdatum", "Begräbnisort"],
} as const;
type Lebensereignis = keyof typeof EREIGNISSE;
const LEBENSEREIGNISSE = Object.keys(EREIGNISSE) as Lebensereignis[];
const TEXTE = { beruf: "Beruf", religion: "Religion" } as const;
type Textfeld = keyof typeof TEXTE;
const TEXTFELDER = Object.keys(TEXTE) as Textfeld[];

export type Angaben = Partial<Record<Lebensereignis, Angabe>> & Partial<Record<Textfeld | "wohnort" | "notiz", string>> & { weitereNamen?: string[] };

const TEXTZIELE = ["fund", "bezug"] as const;
export type Textziel = (typeof TEXTZIELE)[number];

export interface Quelle {
  titel: string;
  link?: string;
  /** Abschrift. */
  text?: string;
  /** Schlüssel des Bildes mit Abschrift, `Recherche:Kennung`. */
  eintrag?: string;
  /** Von wem der Eintrag handelt: vom Gefundenen oder von dem, an dem er hängt. Nur dort gehört der Text in die Lebensgeschichte. */
  textZu?: Textziel;
  /** Der Eintrag in heutigem Deutsch. Steht nie in `funde.json`, sondern kommt erst beim Übernehmen dazu (`mitTexten`). */
  deutsch?: string;
}

/** Bild eines Eintrags im Kirchenbuch mit Abschrift. Liegt in Drive je in einer eigenen Datei, damit `funde.json` klein bleibt. */
export interface Fundeintrag {
  /** Als `data:`-Adresse. */
  bild: string;
  /** Was der Eintrag anders sagt als der Stammbaum. */
  widerspruch?: string;
  /** `felder` sind die Abschrift, `text` ist heutiges Deutsch. */
  lesung: Lesung;
}

export interface Fund {
  /** `Recherche:Kennung`, damit sich zwei Recherchen nie in die Quere kommen. */
  id: string;
  /** Neue Person: an wem sie hängt (Bekannter oder anderer Fund) und als was. */
  zu?: string;
  rolle?: Rolle;
  /** Ergänzung zu jemandem, den es schon gibt. */
  person?: string;
  vorname: string;
  /** Geburtsname. */
  nachname: string;
  nameNachHeirat?: string;
  angaben: Angaben;
  heirat?: Angabe & { mit?: string };
  sicherheit: Sicherheit;
  passt: string[];
  abweichend: string[];
  anmerkung?: string;
  quellen: Quelle[];
  /** Nur ein Link zum Ansehen, etwa zu WikiTree. */
  nurHinweis?: true;
}

export interface Funddatei {
  recherche: string;
  stand: string;
  bekannte: Record<string, Bekannt>;
  funde: Fund[];
  eintraege: Record<string, Fundeintrag>;
  /** Was die App nicht annimmt, und warum. */
  ausgelassen: { id: string; grund: string }[];
}

export interface Entscheidung {
  art: "uebernommen" | "spaeter" | "verworfen";
  zeit: string;
  /** Wer im Stammbaum daraus geworden ist. */
  personId?: string;
}

/** Inhalt von `funde.json`. */
export interface Fundstand {
  schemaVersion: 1;
  bekannte: Record<string, Bekannt>;
  funde: Fund[];
  entscheidungen: Record<string, Entscheidung>;
  /** Von Hand gewählt, wer im Stammbaum gemeint ist. */
  zuordnung: Record<string, string>;
}

export const LEERER_FUNDSTAND: Fundstand = { schemaVersion: 1, bekannte: {}, funde: [], entscheidungen: {}, zuordnung: {} };

export class KeineFunde extends Error {
  override name = "KeineFunde";
}

// --- Einlesen ---

const SATZ = 500;
const LANG = 4000;
const HOECHSTENS_FUNDE = 2000;
const HOECHSTENS_EINTRAEGE = 400;
/** Zeichen der `data:`-Adresse, also gut 2 MB Bild. */
const GROESSTES_BILD = 3_000_000;
const BILDART = /^data:image\/(jpeg|png|webp);base64,/;
const KENNUNG = /^[\w.-]{1,60}$/;

const istWikitree = (link: string | undefined) => !!link && /(^|\.)wikitree\.com$/.test(new URL(link).hostname);

/** Spätestes Geburtsjahr laut Datum; bei „nach“ und Freitext offen. */
function spaetestens(text: string | undefined): number | undefined {
  const d = text ? leseDatum(text) : undefined;
  if (!d?.von || d.art === "nach" || d.art === "freitext") return undefined;
  return (d.bis ?? d.von).j + (d.art === "um" ? 5 : 0);
}

/** Um wie viele Jahre jemand in dieser Rolle höchstens früher und später geboren ist als die Bezugsperson. */
const ALTERSABSTAND = { elternteil: [-75, -12], geschwister: [-50, 50], partner: [-50, 50], kind: [12, 75] } as const;

/** Die Datei kommt von außen: nur Bekanntes übernehmen, Längen begrenzen, Unbrauchbares nennen statt raten. */
export function liesFunde(roh: unknown): Funddatei {
  const objekt = (w: unknown) => (typeof w === "object" && w !== null && !Array.isArray(w) ? (w as Record<string, unknown>) : {});
  const liste = (w: unknown, n: number) => (Array.isArray(w) ? (w as unknown[]).slice(0, n) : []);
  const text = (w: unknown, n = 200) => (typeof w === "string" ? w.trim().slice(0, n) : "");
  const wenn = <K extends string>(feld: K, wert: string) => (wert ? { [feld]: wert } : {}) as Partial<Record<K, string>>;
  const saetze = (w: unknown) => liste(w, 20).map((s) => text(s, SATZ)).filter(Boolean);
  const angabe = (w: unknown): Angabe | undefined => {
    const o = objekt(w);
    const a = { ...wenn("datum", text(o.datum)), ...wenn("ort", text(o.ort)), ...wenn("paten", text(o.paten, SATZ)) };
    return Object.keys(a).length ? a : undefined;
  };

  const alles = objekt(roh);
  if (alles.format !== "ahnenbuch-funde") throw new KeineFunde("Das ist keine Datei mit Funden aus der Recherche.");
  if (alles.schemaVersion !== 1) throw new KeineFunde("Diese Datei ist für eine neuere Fassung der App. Bitte aktualisiere sie zuerst.");
  const recherche = text(alles.recherche);
  if (!KENNUNG.test(recherche)) throw new KeineFunde("In der Datei fehlt, zu welcher Recherche sie gehört.");
  const voll = (id: string) => `${recherche}:${id}`;
  const ausgelassen: Funddatei["ausgelassen"] = [];

  const bekannte: Record<string, Bekannt> = {};
  const geboren = new Map<string, number>();
  for (const [id, w] of Object.entries(objekt(alles.bekannte))) {
    const o = objekt(w);
    const [vorname, nachname] = [text(o.vorname), text(o.nachname)];
    if (!KENNUNG.test(id) || (!vorname && !nachname)) {
      ausgelassen.push({ id: id.slice(0, 60), grund: "Bekannte Person ohne brauchbare Kennung oder Namen" });
      continue;
    }
    const b: Bekannt = {
      vorname, nachname, geschlecht: o.geschlecht === "m" || o.geschlecht === "w" ? o.geschlecht : "u",
      ...wenn("gedcomId", text(o.gedcomId)), ...wenn("geburtsname", text(o.geburtsname)), ...wenn("geburt", text(o.geburt)), ...wenn("tod", text(o.tod)),
    };
    bekannte[voll(id)] = b;
    const jahr = spaetestens(b.geburt) ?? spaetestens(b.tod);
    if (jahr) geboren.set(voll(id), jahr);
  }

  const eintraege: Record<string, Fundeintrag> = {};
  for (const [id, w] of Object.entries(objekt(alles.eintraege))) {
    const { bild, widerspruch, lesung } = objekt(w);
    const weg = (grund: string) => void ausgelassen.push({ id: id.slice(0, 60), grund: `Bild mit Abschrift: ${grund}` });
    if (Object.keys(eintraege).length >= HOECHSTENS_EINTRAEGE) { weg("zu viele Bilder in einer Datei"); continue; }
    if (!KENNUNG.test(id)) { weg("Kennung enthält unerlaubte Zeichen"); continue; }
    const art = typeof bild === "string" ? BILDART.exec(bild)?.[0] : undefined;
    if (typeof bild !== "string" || !art || /[^A-Za-z0-9+/=]/.test(bild.slice(art.length))) { weg("Bild fehlt oder ist unbrauchbar"); continue; }
    if (bild.length > GROESSTES_BILD) { weg("Bild ist zu groß"); continue; }
    try {
      const gelesen = liesLesung(lesung);
      if (!gelesen.lesbar) { weg("Abschrift fehlt"); continue; }
      eintraege[voll(id)] = { bild, ...wenn("widerspruch", text(widerspruch, 2 * SATZ)), lesung: gelesen };
    } catch (e) {
      if (!(e instanceof UngueltigeLesung)) throw e;
      weg(e.message);
    }
  }

  const gelesen = new Map<string, Fund>();
  for (const w of liste(alles.funde, HOECHSTENS_FUNDE)) {
    const o = objekt(w);
    const id = text(o.id);
    const weg = (grund: string) => void ausgelassen.push({ id: id || "ohne Kennung", grund });
    if (!KENNUNG.test(id)) { weg("Kennung fehlt oder enthält unerlaubte Zeichen"); continue; }
    if (gelesen.has(voll(id)) || Object.hasOwn(bekannte, voll(id))) { weg("Kennung kommt zweimal vor"); continue; }
    const quellen = liste(o.quellen, 20).flatMap((q): Quelle[] => {
      const { titel, link, text: abschrift, eintrag, textZu } = objekt(q);
      const adresse = text(link, 2000);
      const gueltig = URL.canParse(adresse) && new URL(adresse).protocol === "https:";
      const t = text(titel, SATZ) || (gueltig ? new URL(adresse).hostname : "");
      const schluessel = voll(text(eintrag));
      const mitBild = Object.hasOwn(eintraege, schluessel);
      const handeltVon = TEXTZIELE.find((z) => z === textZu);
      return t ? [{ titel: t, ...(gueltig && { link: adresse }), ...wenn("text", text(abschrift, LANG)), ...(mitBild && { eintrag: schluessel, ...(handeltVon && { textZu: handeltVon }) }) }] : [];
    });
    if (!quellen.length) { weg("Quelle fehlt"); continue; }
    const sicherheit = text(o.sicherheit);
    if (!Object.hasOwn(SICHERHEIT, sicherheit)) { weg("Einstufung fehlt (sicher, wahrscheinlich, unsicher)"); continue; }
    const [zu, person, rolle] = [text(o.zu), text(o.person), text(o.rolle)];
    // WikiTree erlaubt Apps nicht, Daten von dort zu behalten: Übrig bleibt nur der Link.
    const nurHinweis = o.nurHinweis === true || quellen.every((q) => istWikitree(q.link));
    const grund = { id: voll(id), sicherheit: sicherheit as Sicherheit, quellen };
    if (nurHinweis) {
      const bezug = person || zu;
      if (!bezug) { weg("Es fehlt, zu wem der Hinweis gehört"); continue; }
      const ohneText = quellen.map(({ titel, link, ...mehr }) => ({ titel, link, ...(!istWikitree(link) && mehr) }));
      const dazu = quellen.some((q) => istWikitree(q.link)) ? {} : wenn("anmerkung", text(o.anmerkung, LANG));
      gelesen.set(voll(id), { ...grund, quellen: ohneText, person: voll(bezug), vorname: "", nachname: "", angaben: {}, passt: [], abweichend: [], ...dazu, nurHinweis: true });
      continue;
    }
    if (!!person === !!zu) { weg("Genau eines von „zu“ und „person“ muss angegeben sein"); continue; }
    if (zu && !Object.hasOwn(ROLLEN, rolle)) { weg("Unbekannte Rolle"); continue; }
    const [vorname, nachname] = person ? ["", ""] : [text(o.vorname), text(o.nachname)];
    if (zu && !vorname && !nachname) { weg("Name fehlt"); continue; }

    const a = objekt(o.angaben);
    const angaben: Angaben = {};
    for (const art of LEBENSEREIGNISSE) {
      const e = angabe(a[art]);
      if (e) angaben[art] = art === "taufe" ? e : { ...wenn("datum", e.datum ?? ""), ...wenn("ort", e.ort ?? "") };
    }
    // Sonst stünde im Baum „Daten unbekannt“, obwohl das Jahr feststeht.
    const taufjahr = zu && !angaben.geburt?.datum && angaben.taufe?.datum ? leseDatum(angaben.taufe.datum)?.von?.j : undefined;
    if (taufjahr) angaben.geburt = { ...angaben.geburt, datum: `um ${taufjahr}` };
    for (const f of [...TEXTFELDER, "wohnort"] as const) if (text(a[f])) angaben[f] = text(a[f]);
    if (text(a.notiz, LANG)) angaben.notiz = text(a.notiz, LANG);
    const weitere = liste(a.weitereNamen, 10).map((n) => text(n)).filter(Boolean);
    if (weitere.length) angaben.weitereNamen = weitere;
    const heirat = angabe(o.heirat);
    const mit = text(objekt(o.heirat).mit);
    gelesen.set(voll(id), {
      ...grund,
      ...(zu ? { zu: voll(zu), rolle: rolle as Rolle } : { person: voll(person) }),
      vorname, nachname, ...wenn("nameNachHeirat", text(o.nameNachHeirat)), angaben,
      ...(heirat && { heirat: { ...wenn("datum", heirat.datum ?? ""), ...wenn("ort", heirat.ort ?? ""), ...(mit && { mit: voll(mit) }) } }),
      passt: saetze(o.passt), abweichend: saetze(o.abweichend), ...wenn("anmerkung", text(o.anmerkung, LANG)),
    });
  }

  // Von den Bekannten aus aufwärts: So fällt weg, was im Leeren oder im Kreis hängt.
  const gut = new Set(Object.keys(bekannte));
  const funde: Fund[] = [];
  let offen = [...gelesen.values()];
  for (let weiter = true; weiter; ) {
    weiter = false;
    offen = offen.filter((f) => {
      const bezug = (f.zu ?? f.person)!;
      if (!gut.has(bezug)) return true;
      // An einem bloßen Hinweis kann niemand hängen.
      if (f.nurHinweis) { funde.push(f); return false; }
      const p = alsPerson(f);
      const tot = !!(f.angaben.tod ?? f.angaben.begraebnis);
      const ausBezug = geboren.get(bezug);
      const jahr = spaetestens(f.angaben.geburt?.datum) ?? spaetestens(f.angaben.taufe?.datum) ??
        (ausBezug === undefined ? undefined : ausBezug + (f.rolle ? ALTERSABSTAND[ROLLEN[f.rolle].art][1] : 0));
      const grenze = jahr === undefined ? { ...p, ereignisse: [] } : { ...p, ereignisse: trageEin([], "geburt", { datum: leseDatum(String(jahr)) }) };
      const kurz = f.id.slice(recherche.length + 1);
      if (!tot && !(f.person && bekannte[f.person]?.tod) && lebtVielleicht(grenze)) {
        ausgelassen.push({ id: kurz, grund: "Lebt vielleicht noch: Sterbedatum fehlt" });
        return false;
      }
      if (jahr) geboren.set(f.id, jahr);
      if (f.zu) gut.add(f.id);
      funde.push(f);
      weiter = true;
      return false;
    });
  }
  ausgelassen.push(...offen.map((f) => ({ id: f.id.slice(recherche.length + 1), grund: "Die Person, zu der es gehört, fehlt in der Datei" })));
  const reihe = [...gelesen.keys()];
  return { recherche, stand: text(alles.stand), bekannte, eintraege, funde: funde.sort((a, b) => reihe.indexOf(a.id) - reihe.indexOf(b.id)), ausgelassen };
}

/** Woran sich derselbe Fund einer anderen Recherche erkennen lässt. */
function merkmal(stand: Fundstand, schluessel: string): string {
  const b = stand.bekannte[schluessel];
  const jahr = (t?: string) => (t && leseDatum(t)?.von?.j) || "";
  if (b) return [vereinfache(b.vorname), vereinfache(b.nachname), jahr(b.geburt)].join("|");
  const f = stand.funde.find((x) => x.id === schluessel);
  if (!f) return schluessel;
  const inhalt = f.person ? JSON.stringify([f.angaben, f.heirat?.datum, f.nurHinweis && f.quellen.map((q) => q.link)]) : [f.rolle, vereinfache(`${f.vorname} ${f.nachname}`), jahr(f.angaben.geburt?.datum)].join("|");
  return `${merkmal(stand, (f.zu ?? f.person)!)} > ${inhalt}`;
}

/**
 * Nimmt eine Datei auf. Eine spätere Fassung derselben Recherche ersetzt die frühere; was entschieden ist, bleibt
 * entschieden, auch wenn eine andere Recherche dasselbe noch einmal findet.
 */
export function nimmAuf(alt: Fundstand, datei: Funddatei): { stand: Fundstand; neu: Fund[]; entfernt: number } {
  const eigene = (id: string) => id.startsWith(`${datei.recherche}:`);
  const da = new Set(datei.funde.map((f) => f.id));
  const vorher = new Set(alt.funde.map((f) => f.id));
  // Entschiedenes bleibt nachlesbar, auch wenn es in der neuen Fassung fehlt.
  const bleibt = alt.funde.filter((f) => !da.has(f.id) && (!eigene(f.id) || alt.entscheidungen[f.id]));
  const stand: Fundstand = {
    ...alt,
    bekannte: { ...alt.bekannte, ...datei.bekannte },
    funde: [...bleibt, ...datei.funde],
    entscheidungen: { ...alt.entscheidungen },
  };
  const verworfen = new Map(bleibt.flatMap((f) => (!eigene(f.id) && alt.entscheidungen[f.id]?.art === "verworfen" ? [[merkmal(stand, f.id), alt.entscheidungen[f.id]!] as const] : [])));
  if (verworfen.size) {
    for (const f of datei.funde) {
      const schon = verworfen.get(merkmal(stand, f.id));
      if (schon && !stand.entscheidungen[f.id]) stand.entscheidungen[f.id] = schon;
    }
  }
  return { stand, neu: datei.funde.filter((f) => !vorher.has(f.id)), entfernt: alt.funde.length - bleibt.length - alt.funde.filter((f) => da.has(f.id)).length };
}

// --- Wer im Stammbaum gemeint ist ---

const wannWar = (p: Person, art: EreignisArt) => ereignis(p, art)?.datum;

function vergleiche(text: string | undefined, d: Datum | undefined): "gleich" | "anders" | "offen" {
  const t = text ? leseDatum(text) : undefined;
  if (!t?.von || !d?.von) return "offen";
  if (zeigeDatum(t) === zeigeDatum(d)) return "gleich";
  return Math.abs(t.von.j - d.von.j) > 2 ? "anders" : "offen";
}

export interface Zuordnung {
  person?: Person;
  /** Wer es sein könnte, wenn es nicht eindeutig ist. */
  kandidaten: Person[];
}

/**
 * Die Recherche beruht auf der Datei aus WinAhnen, der Stammbaum in Drive kann abweichen. Die Kennung allein genügt
 * deshalb nie; ohne eindeutigen Treffer wählt der Nutzer.
 */
export function findeBekannten(baum: Stammbaum, b: Bekannt): Zuordnung {
  const personen = Object.values(baum.personen);
  const nachnamen = [b.nachname, b.geburtsname ?? ""].map((n) => vereinfache(ohneZusatz(n))).filter(Boolean);
  const daten = (p: Person) => [vergleiche(b.geburt, wannWar(p, "geburt")), vergleiche(b.tod, wannWar(p, "tod"))];
  const passend = personen.filter((p) => gleicherVorname(p.vorname, b.vorname) || (!p.vorname && !b.vorname)).filter((p) => {
    const seine = alleNachnamen(p).map((n) => vereinfache(ohneZusatz(n.replace(/^(geb|verh|verw)\.?\s+/i, "")))).filter(Boolean);
    return (!nachnamen.length && !seine.length) || nachnamen.some((n) => seine.includes(n));
  }).filter((p) => (p.geschlecht === "u" || b.geschlecht === "u" || p.geschlecht === b.geschlecht) && !daten(p).includes("anders"));

  const gleicheKennung = b.gedcomId ? passend.filter((p) => p.gedcomId === b.gedcomId) : [];
  if (gleicheKennung.length === 1) return { person: gleicheKennung[0], kandidaten: [] };
  const [einziger, ...weitere] = passend;
  if (einziger && !weitere.length && daten(einziger).includes("gleich")) return { person: einziger, kandidaten: [] };
  const suche: NochJemand = { ...LEERE_PERSON, rolle: b.geschlecht === "w" ? "schwester" : "bruder", vorname: b.vorname, nachname: ohneZusatz(b.nachname), geburt: b.geburt ?? "" };
  const aehnlich = aehnliche(baum, neuePerson({ geschlecht: "u" }, { von: "", zeit: "" }), suche);
  return { kandidaten: [...new Set([...passend, ...aehnlich])].slice(0, 6) };
}

/** Wer hinter einem Schlüssel steht: ein Bekannter oder ein schon übernommener Fund. */
export function personZu(baum: Stammbaum, stand: Fundstand, schluessel: string): Zuordnung {
  const gewaehlt = baum.personen[stand.zuordnung[schluessel] ?? ""];
  if (gewaehlt) return { person: gewaehlt, kandidaten: [] };
  const b = stand.bekannte[schluessel];
  if (b) return findeBekannten(baum, b);
  const e = stand.entscheidungen[schluessel];
  return { person: e?.art === "uebernommen" ? baum.personen[e.personId ?? ""] : undefined, kandidaten: [] };
}

// --- Stand der einzelnen Funde ---

/** Ergänzung zu jemandem im Stammbaum, die außer der Quelle nichts einträgt. */
const nurQuelle = (f: Fund) => !!f.person && !f.nurHinweis && !f.heirat && !f.nameNachHeirat && !Object.keys(f.angaben).length;

/** Bringt nur Links zum Kirchenbuch, sicher zugeordnet und ohne Widerspruch: Das muss niemand einzeln prüfen. */
const istReinerLink = (f: Fund) =>
  nurQuelle(f) && f.sicherheit === "sicher" && !f.abweichend.length && f.quellen.every(({ titel, link }) => link && istKirchenbuch(titel, link));

/** Ob von den Links noch etwas bei der Person steht; nach „Rückgängig“ ist beides weg. */
const linkSteht = (f: Fund, p: Person) => f.quellen.some(({ link }) => link && (p.kirchenbuch?.some((k) => k.link === link) || p.vertraulich?.includes(link)));

/** „wartet“: Zuerst muss die Person eingetragen sein, an der er hängt. „entfallen“: Sie wurde verworfen. */
export type Lage = "offen" | "wartet" | "spaeter" | "uebernommen" | "verworfen" | "entfallen";

export function lageVon(baum: Stammbaum, stand: Fundstand, fund: Fund): Lage {
  const e = stand.entscheidungen[fund.id];
  if (e?.art === "verworfen") return "verworfen";
  if (e?.art === "uebernommen") {
    const person = baum.personen[e.personId ?? ""];
    // Sonst wären nach „Rückgängig“ alle gesammelt übernommenen Links verloren.
    if (person && istReinerLink(fund) && !linkSteht(fund, person)) return "offen";
    if (person) return "uebernommen";
    // Wer später gelöscht wurde, soll nicht wiederkommen; nach „Rückgängig“ steht der Fund wieder zur Wahl.
    if (baum.papierkorb.some((k) => k.art === "person" && (k.daten as { person?: Person }).person?.id === e.personId)) return "verworfen";
  }
  const davor = stand.funde.find((f) => f.id === (fund.zu ?? fund.person));
  if (davor) {
    const lage = lageVon(baum, stand, davor);
    if (lage === "verworfen" || lage === "entfallen") return "entfallen";
    if (lage !== "uebernommen") return "wartet";
  }
  return e?.art === "spaeter" ? "spaeter" : "offen";
}

export interface Fundgruppe {
  /** Schlüssel des Bekannten, an dem alles hängt. */
  schluessel: string;
  bekannt: Bekannt;
  zuordnung: Zuordnung;
  /** Jede Kette der Reihe nach, zuerst die Nächsten. */
  funde: { fund: Fund; lage: Lage; stufe: number }[];
  /** Die Quelle widerspricht dem, was über die Person im Stammbaum steht, und darüber ist noch nicht entschieden. */
  abweichung: boolean;
}

/** Neue Personen und Angaben zu schon eingetragenen getrennt zählen: Unter „Funden“ kann sich niemand etwas vorstellen. */
export function zaehltext(funde: readonly Fund[]): string {
  const neue = funde.filter((f) => f.rolle);
  const nurVorfahren = neue.every(istElternteil);
  const neuerText = neue.length === 1 ? (nurVorfahren ? "1 neuer Vorfahre" : "1 neue Person") : `${neue.length} neue ${nurVorfahren ? "Vorfahren" : "Personen"}`;
  const angaben = funde.length - neue.length;
  return [neue.length > 0 && neuerText, angaben > 0 && (angaben === 1 ? "1 Angabe" : `${angaben} Angaben`)].filter(Boolean).join(" und ");
}

/** Frühester und spätester Tag, den ein Datum meinen kann, als vergleichbare Zahlen. */
function spanne(text: string): [number, number] | undefined {
  const d = leseDatum(text);
  if (!d?.von || d.art === "freitext") return undefined;
  const { von, bis = von } = d;
  const [ab, bisTag] = [sortierwert(von), bis.j * 10000 + (bis.m ?? 12) * 100 + (bis.t ?? 31)];
  switch (d.art) {
    case "um": return [ab - 5 * 10000, bisTag + 5 * 10000];
    case "vor": return [-Infinity, bisTag];
    case "nach": return [ab, Infinity];
    default: return [ab, bisTag];
  }
}

/** Anders, nicht bloß genauer: „1861“ und „3.5.1861“ vertragen sich, ebenso „Villach“ und „Villach, Kärnten“. */
function widersprichtZeile({ id, neu, bisher }: Fundzeile): boolean {
  if (!bisher) return false;
  if (id.endsWith(".ort")) return !vereinfache(neu).includes(vereinfache(bisher)) && !vereinfache(bisher).includes(vereinfache(neu));
  if (!id.endsWith(".datum")) return false;
  const [a, b] = [spanne(neu), spanne(bisher)];
  return !!a && !!b && (a[0] > b[1] || b[0] > a[1]);
}

export const FUNDART = { neu: "Neue Person", ergaenzung: "Ergänzung", abweichung: "Abweichung", hinweis: "Hinweis" } as const;
export type Fundart = keyof typeof FUNDART;

/** Was der Fund für den Stammbaum bedeutet, bezogen auf die Stelle, die zuerst vorgeschlagen wird. */
export function artVon(baum: Stammbaum, stand: Fundstand, f: Fund): Fundart {
  if (f.nurHinweis) return "hinweis";
  // Auch ein gefundener Elternteil kann schon eingetragen sein.
  const ziel = zieleVon(baum, stand, f).ziele[0]?.wert;
  if (f.rolle && !zielperson(ziel)) return "neu";
  return zeilenZu(baum, stand, f, ziel).some(widersprichtZeile) ? "abweichung" : "ergaenzung";
}

/** Darüber ist nichts mehr zu entscheiden. */
export const istEntschieden = (lage: Lage) => lage === "uebernommen" || lage === "verworfen" || lage === "entfallen";

/**
 * „abweichend“ allein genügt nicht, dort steht auch Belangloses. Was es zur Person selbst gibt, geht vor; ihre Eltern
 * nennen den Widerspruch nur im Text („im Stammbaum steht …“, „im Stammbaum der 3.5.1861“) und kennen spätere Korrekturen nicht.
 */
function weichtAb(baum: Stammbaum, stand: Fundstand, funde: Fundgruppe["funde"]): boolean {
  const direkte = funde.filter((f) => f.stufe === 0);
  const unentschieden = direkte.filter((f) => f.lage === "offen" || f.lage === "spaeter").map((f) => f.fund);
  if (direkte.some((f) => f.fund.person && !nurQuelle(f.fund))) {
    return unentschieden.some((f) => f.person && (f.nurHinweis ? !!f.anmerkung : artVon(baum, stand, f) === "abweichung"));
  }
  return unentschieden.some((f) => f.abweichend.some((satz) => /im Stammbaum (steh|der \d)/i.test(satz)));
}

export interface Linkfund {
  fund: Fund;
  person: Person;
}

/** Offene Funde, die nur einen Link bringen, zum gesammelten Übernehmen. Ist unklar, wer gemeint ist, bleibt die einzelne Karte. */
export const reineLinks = (gruppen: readonly Fundgruppe[]): Linkfund[] =>
  gruppen.flatMap(({ funde, zuordnung: { person } }) => (person ? funde.filter((f) => f.lage === "offen" && istReinerLink(f.fund)).map(({ fund }) => ({ fund, person })) : []));

/** Funde nach der Person im Stammbaum, zu der sie führen: Widersprüche zuerst, dann, wo sonst etwas zu tun ist. */
export function gruppiere(baum: Stammbaum, stand: Fundstand): Fundgruppe[] {
  const an = new Map<string, Fund[]>();
  for (const f of stand.funde) {
    const bezug = (f.zu ?? f.person)!;
    an.set(bezug, [...(an.get(bezug) ?? []), f]);
  }
  const kette = (schluessel: string, stufe: number): Fundgruppe["funde"] =>
    (an.get(schluessel) ?? []).flatMap((fund) => [{ fund, lage: lageVon(baum, stand, fund), stufe }, ...kette(fund.id, stufe + 1)]);
  const gruppen: Omit<Fundgruppe, "abweichung">[] = [];
  for (const [schluessel, bekannt] of Object.entries(stand.bekannte)) {
    const funde = kette(schluessel, 0);
    if (!funde.length) continue;
    const zuordnung = personZu(baum, stand, schluessel);
    // Zwei Recherchen können dieselbe Person verschieden benennen.
    const schon = zuordnung.person && gruppen.find((g) => g.zuordnung.person === zuordnung.person);
    if (schon) schon.funde.push(...funde);
    else gruppen.push({ schluessel, bekannt, zuordnung, funde });
  }
  const stufen = Object.keys(SICHERHEIT);
  const rang = (g: Fundgruppe) => {
    const offene = g.funde.filter((f) => f.lage === "offen");
    if (offene.length && g.abweichung) return -1;
    if (offene.length) return Math.min(...offene.map((f) => stufen.indexOf(f.fund.sicherheit)));
    return g.funde.some((f) => f.lage === "spaeter") ? 5 : 9;
  };
  const fertig = gruppen.map((g) => ({ ...g, abweichung: weichtAb(baum, stand, g.funde) }));
  return fertig.map((g) => [rang(g), g] as const).sort(([a], [b]) => a - b).map(([, g]) => g);
}

// --- An der Lücke im Stammbaum ---

export type Elternrolle = "vater" | "mutter";

/** Ein Fund für einen Platz, der im Stammbaum noch leer ist. */
export interface Lueckenvorschlag {
  fund: Fund & { rolle: Elternrolle };
  /** Wie viele Vorfahren an ihm hängen und erst nach ihm an die Reihe kommen. */
  dahinter: number;
}

/** Je Person im Stammbaum die Vorschläge für fehlende Eltern, der bessere zuerst. */
export type Lueckenvorschlaege = ReadonlyMap<string, Partial<Record<Elternrolle, Lueckenvorschlag[]>>>;

export const KEINE_VORSCHLAEGE: Lueckenvorschlaege = new Map();

/**
 * Nur, was jetzt zu entscheiden ist: Zurückgestelltes steht weiter in der Liste, wäre hier aber immer im Weg. Die Eltern
 * eines Gefundenen kommen dazu, sobald er übernommen ist.
 */
export function vorschlaegeAnLuecken(baum: Stammbaum, stand: Fundstand): Lueckenvorschlaege {
  const an = new Map<string, Fund[]>();
  for (const f of stand.funde) if (f.zu) an.set(f.zu, [...(an.get(f.zu) ?? []), f]);
  const zaehle = (id: string): number => (an.get(id) ?? []).filter((f) => stand.entscheidungen[f.id]?.art !== "verworfen").reduce((n, f) => n + 1 + zaehle(f.id), 0);
  const alle = new Map<string, Partial<Record<Elternrolle, Lueckenvorschlag[]>>>();
  for (const [bezug, funde] of an) {
    const offene = funde.filter(istElternteil).filter((f) => lageVon(baum, stand, f) === "offen");
    const person = offene.length ? personZu(baum, stand, bezug).person : undefined;
    if (!person) continue;
    const leer = fehlendeEltern(baum, person);
    for (const fund of offene) {
      if (!leer.includes(fund.rolle)) continue;
      const da = alle.get(person.id) ?? {};
      alle.set(person.id, { ...da, [fund.rolle]: [...(da[fund.rolle] ?? []), { fund, dahinter: zaehle(fund.id) }] });
    }
  }
  return alle;
}

// --- Anzeigen und Übernehmen ---

export const fundname = (f: Fund) => [f.vorname, f.nachname].filter(Boolean).join(" ") || "Ohne Namen";

const istElternteil = (f: Fund): f is Fund & { rolle: Elternrolle } => f.rolle === "vater" || f.rolle === "mutter";
const geschlechtVon = (f: Fund): Geschlecht => (f.rolle ? ROLLEN[f.rolle].geschlecht : "u");

export interface Fundzeile {
  id: string;
  titel: string;
  neu: string;
  /** Was jetzt an dieser Stelle steht. */
  bisher?: string;
  /** Kommt dazu, statt etwas zu ersetzen. */
  haengtAn?: true;
  /** Angehakt, auch wenn dort schon etwas steht. */
  vorgewaehlt?: true;
}

interface Aenderung extends Fundzeile {
  person?: (p: Person) => Person;
  /** An der Person, an der ein neu Gefundener hängt. */
  bezug?: (p: Person) => Person;
  familie?: (f: Familie) => Familie;
}

const zeige = (datum: string) => zeigeDatum(leseDatum(datum)!);
const gleich = (a: string, b: string) => a === b || vereinfache(a) === vereinfache(b);

/**
 * Die Einträge, deren Text beim Übernehmen in eine Lebensgeschichte kann. Fehlt, von wem er handelt (ältere Datei, Hochzeit der
 * Schwester), bleibt er beim Bild: Vater und Sohn heißen zu oft gleich, um es am Namen zu erraten.
 */
export const eintraegeVon = (f: Fund): string[] => (f.nurHinweis ? [] : [...new Set(f.quellen.flatMap((q) => (q.textZu && q.eintrag) || []))]);

/** Der Fund mit den Texten in heutigem Deutsch, je Schlüssel des Eintrags. */
export const mitTexten = (f: Fund, texte: Readonly<Record<string, string | undefined>>): Fund => ({
  ...f,
  quellen: f.quellen.map((q) => {
    const deutsch = q.eintrag && q.textZu && !f.nurHinweis ? texte[q.eintrag] : undefined;
    return deutsch ? { ...q, deutsch } : q;
  }),
});

const haengeAn = (absatz: string) => (p: Person): Person => ({ ...p, notiz: [p.notiz, absatz].filter(Boolean).join("\n\n") });

/** Je Eintrag ein Absatz mit der Quelle davor, damit man in der Lebensgeschichte sieht, woher er kommt. */
function textzeilen(f: Fund, p: Person | undefined, bezug: Person | undefined): Aenderung[] {
  return f.quellen.flatMap(({ titel, eintrag, deutsch, textZu }): Aenderung[] => {
    const text = deutsch?.trim();
    const beimBezug = textZu === "bezug" && !!f.rolle;
    const wer = beimBezug ? bezug : p;
    // Vater und Mutter kommen oft aus demselben Eintrag; der zweite Fund brächte den Text noch einmal.
    if (!text || (beimBezug && !bezug) || wer?.notiz?.includes(text)) return [];
    const absatz = `${titel}, in heutigem Deutsch${text.includes("[?]") ? " ([?] ist nicht sicher zu lesen)" : ""}:\n${text}`;
    return [{
      id: `eintrag.${eintrag}`, titel: `Lebensgeschichte von ${wer ? kurzName(wer) : fundname(f)}`, neu: absatz, vorgewaehlt: true,
      ...(wer?.notiz && { bisher: "vorhanden", haengtAn: true }), [beimBezug ? "bezug" : "person"]: haengeAn(absatz),
    }];
  });
}

function aenderungen(f: Fund, p: Person | undefined, familie: Familie | undefined, bezug?: Person): Aenderung[] {
  const zeilen: Aenderung[] = [];
  const { angaben } = f;
  for (const art of LEBENSEREIGNISSE) {
    const a = angaben[art];
    const jetzt = p && ereignis(p, art);
    const setze = (neu: { datum?: Datum; ort?: string }) => (x: Person) => ({ ...x, ereignisse: trageEin(x.ereignisse, art, neu) });
    if (a?.datum) zeilen.push({ id: `${art}.datum`, titel: EREIGNISSE[art][0], neu: zeige(a.datum), bisher: jetzt?.datum && zeigeDatum(jetzt.datum), person: setze({ datum: leseDatum(a.datum) }) });
    if (a?.ort) zeilen.push({ id: `${art}.ort`, titel: EREIGNISSE[art][1], neu: a.ort, bisher: jetzt?.ort, person: setze({ ort: a.ort }) });
    const { paten } = a ?? {};
    if (paten) {
      const mitPaten = (x: Person) => {
        const da = ereignis(x, "taufe") ? x : { ...x, ereignisse: [...x.ereignisse, { id: `e_${x.id}_taufe`, art: "taufe" as const }] };
        const taufe = ereignis(da, "taufe")!;
        return { ...da, ereignisse: da.ereignisse.map((e) => (e === taufe ? { ...e, paten } : e)) };
      };
      zeilen.push({ id: "taufe.paten", titel: "Taufpaten", neu: paten, bisher: jetzt?.paten, person: mitPaten });
    }
  }
  if (angaben.wohnort) {
    const ort = angaben.wohnort;
    zeilen.push({ id: "wohnort", titel: "Wohnort", neu: ort, bisher: p && ereignis(p, "wohnort")?.ort, person: (x) => ({ ...x, ereignisse: trageEin(x.ereignisse, "wohnort", { ort }) }) });
  }
  for (const feld of TEXTFELDER) {
    const wert = angaben[feld];
    if (wert) zeilen.push({ id: feld, titel: TEXTE[feld], neu: wert, bisher: p?.[feld], person: (x) => ({ ...x, [feld]: wert }) });
  }
  for (const [i, name] of (angaben.weitereNamen ?? []).entries()) {
    if (!p?.weitereNamen?.some((n) => gleich(n, name))) zeilen.push({ id: `name${i}`, titel: "Weiterer Name", neu: name, person: (x) => ({ ...x, weitereNamen: [...(x.weitereNamen ?? []), name] }) });
  }
  const { nameNachHeirat: danach, heirat } = f;
  if (danach && !(p && alleNachnamen(p).some((n) => gleich(n, danach)))) {
    const datum = heirat?.datum ? leseDatum(heirat.datum) : undefined;
    zeilen.push({ id: "nameNachHeirat", titel: "Nachname nach der Hochzeit", neu: danach, person: (x) => mitHeiratsnamen(x, { id: `n_${x.id}_heirat`, name: danach, anlass: "heirat", ...(datum && { datum }) }) });
  }
  if (angaben.notiz) {
    const notiz = angaben.notiz;
    if (!p?.notiz?.includes(notiz)) zeilen.push({ id: "notiz", titel: "Lebensgeschichte", neu: notiz, bisher: p?.notiz && "vorhanden", ...(p?.notiz && { haengtAn: true }), person: haengeAn(notiz) });
  }
  zeilen.push(...textzeilen(f, p, bezug));
  const wessen = istElternteil(f) ? "Hochzeit der Eltern" : "Hochzeit";
  const hochzeit = familie && ereignis(familie, "heirat");
  const trau = (neu: { datum?: Datum; ort?: string }) => (x: Familie) => ({ ...x, ereignisse: trageEin(x.ereignisse, "heirat", neu) });
  if (heirat?.datum) zeilen.push({ id: "heirat.datum", titel: wessen, neu: zeige(heirat.datum), bisher: hochzeit?.datum && zeigeDatum(hochzeit.datum), familie: trau({ datum: leseDatum(heirat.datum) }) });
  if (heirat?.ort) zeilen.push({ id: "heirat.ort", titel: `${wessen}, Ort`, neu: heirat.ort, bisher: hochzeit?.ort, familie: trau({ ort: heirat.ort }) });
  return zeilen.filter((z) => z.haengtAn || !z.bisher || !gleich(z.bisher, z.neu));
}

/** Der Fund als Person, nur für Vergleiche und die Anzeige der Jahre. */
export function alsPerson(f: Fund): Person {
  const leer = { ...neuePerson({ vorname: f.vorname, nachname: f.nachname, geschlecht: geschlechtVon(f) }, { von: "", zeit: "" }), id: f.id };
  return aenderungen(f, undefined, undefined).reduce((p, z) => z.person?.(p) ?? p, leer);
}

/** An wem der Fund hängt. */
const bezugVon = (baum: Stammbaum, stand: Fundstand, f: Fund) => personZu(baum, stand, (f.zu ?? f.person)!).person;

/** Die Familie, zu der eine gefundene Hochzeit gehört; `undefined`, solange es sie nicht gibt. */
function hochzeitsfamilie(baum: Stammbaum, stand: Fundstand, f: Fund, personId: string | undefined): Familie | undefined {
  const zu = f.zu ? personZu(baum, stand, f.zu).person : undefined;
  if (istElternteil(f)) return baum.familien[zu?.elternFamilieId ?? ""];
  const person = baum.personen[personId ?? ""];
  const art = f.rolle && ROLLEN[f.rolle].art;
  const mit = art === "partner" ? zu : f.heirat?.mit ? personZu(baum, stand, f.heirat.mit).person : undefined;
  return person && mit && familienVon(baum, person).find((x) => partnerIn(baum, x, person)?.id === mit.id);
}

/** Als Elternteil oder Partner bekommt die Person die Familie beim Übernehmen. */
const entstehtMitVerknuepfung = (f: Fund) => !!f.rolle && ["elternteil", "partner"].includes(ROLLEN[f.rolle].art);

const zielperson = (ziel: string | undefined) => (ziel?.startsWith("da:") ? ziel.split(":")[1] : undefined);

/** Angaben, die sich vom Stammbaum unterscheiden, je nachdem, wer die Person dort ist. */
export function zeilenZu(baum: Stammbaum, stand: Fundstand, f: Fund, ziel: string | undefined): Fundzeile[] {
  const id = zielperson(ziel);
  return aenderungen(f, baum.personen[id ?? ""], hochzeitsfamilie(baum, stand, f, id), bezugVon(baum, stand, f))
    // Ohne gemeinsame Familie gäbe es keinen Platz für die Hochzeit.
    .filter((z) => !z.familie || entstehtMitVerknuepfung(f) || !!hochzeitsfamilie(baum, stand, f, id))
    .map(({ id: zeile, titel, neu, bisher, haengtAn, vorgewaehlt }) => ({ id: zeile, titel, neu, ...(bisher && { bisher }), ...(haengtAn && { haengtAn }), ...(vorgewaehlt && { vorgewaehlt }) }));
}

export interface Fundziele {
  ziele: Ziel[];
  aehnliche: Person[];
  /** Wer die Stelle schon hat, wenn dort niemand mehr dazukann. */
  besetzt?: Person;
}

/** Wohin der Fund kommen könnte, das Wahrscheinlichste zuerst. */
export function zieleVon(baum: Stammbaum, stand: Fundstand, f: Fund): Fundziele {
  const bezug = bezugVon(baum, stand, f);
  if (!bezug) return { ziele: [], aehnliche: [] };
  if (!f.rolle) return { ziele: [{ wert: `da:${bezug.id}`, name: kurzName(bezug) }], aehnliche: [] };
  const n: NochJemand = { ...LEERE_PERSON, rolle: f.rolle, vorname: f.vorname, nachname: f.nachname, geburt: f.angaben.geburt?.datum ?? "", tod: f.angaben.tod?.datum ?? "" };
  const vorschlag = vorschlagNochJemand(baum, bezug, n);
  // Früher hießen viele gleich: Wer vom Alter her nicht in Frage kommt, würde nur verwirren.
  const zeitlich = (p: Person | undefined) => {
    const [a, b] = [p, bezug].map((x) => x && wannWar(x, "geburt")?.von?.j);
    const [von, bis] = ALTERSABSTAND[ROLLEN[f.rolle!].art];
    return !a || !b || (a - b >= von && a - b <= bis);
  };
  const gleiche = vorschlag.aehnliche.filter(zeitlich);
  const ziele = vorschlag.ziele.filter((z) => zeitlich(baum.personen[zielperson(z.wert) ?? ""]) || z.name.endsWith("schon eingetragen"));
  if (!istElternteil(f)) return { ziele, aehnliche: gleiche };

  const eltern = elternVon(baum, bezug);
  const besetzt = eltern.find((e) => e.geschlecht === ROLLEN[f.rolle].geschlecht) ?? (eltern.length > 1 ? eltern[0] : undefined);
  if (besetzt) {
    const schon = ziele.filter((z) => eltern.some((e) => z.wert === `da:${e.id}`));
    return { ziele: schon, aehnliche: [], ...(!schon.length && { besetzt }) };
  }
  // Ist der Vater mit der Mutter schon ein Paar, gehört das Kind in deren Familie statt in eine zweite.
  const inFamilie = (z: Ziel): Ziel[] => {
    const p = baum.personen[zielperson(z.wert) ?? ""];
    if (!p || bezug.elternFamilieId) return [z];
    return [...familienVon(baum, p).filter((x) => !ergaebeKreis(baum, partnerIds(x), [bezug.id])).map((x) => {
      const partner = partnerIn(baum, x, p);
      return { wert: `${z.wert}:${x.id}`, name: `${z.name}, ${partner ? `Kind mit ${kurzName(partner)}` : "bei den Kindern dort"}` };
    }), z];
  };
  return { ziele: ziele.flatMap(inFamilie), aehnliche: gleiche };
}

/** Beim Ansehen der Person als Knopf. Bloße Hinweise nicht: Sie sind ungeprüft, und Gäste sehen diese Links. */
const kirchenbuecher = (f: Fund) =>
  f.nurHinweis ? [] : f.quellen.flatMap(({ titel, link }) => (link && istKirchenbuch(titel, link) ? [{ id: neueId("k"), link, titel }] : []));

/** Steht danach in der vertraulichen Notiz: Eine eigene Quellenverwaltung hat die App bewusst nicht. */
const quellenzeilen = (f: Fund) =>
  f.quellen.map((q) => `${f.nurHinweis ? "Recherche, noch zu prüfen" : `Quelle (Recherche, ${SICHERHEIT[f.sicherheit].toLowerCase()})`}: ${[q.titel, q.link].filter(Boolean).join(", ")}`);

export interface Fundwahl {
  ziel: string;
  /** Kennungen der gewählten Zeilen. */
  zeilen: ReadonlySet<string>;
  /** Kennung, die eine neue Person bekommt; steht vorher fest, damit sie sich zum Fund merken lässt. */
  neueId: string;
}

/** Kennung der Person nach dem Übernehmen. */
export const personNach = ({ ziel, neueId }: Pick<Fundwahl, "ziel" | "neueId">) => zielperson(ziel) ?? neueId;

/** Trägt den Fund ein: Person, Verknüpfung, gewählte Angaben und Quelle. */
export function uebernimmFund(baum: Stammbaum, stand: Fundstand, f: Fund, wahl: Fundwahl, wer: Urheber): Stammbaum {
  const bezug = bezugVon(baum, stand, f);
  if (!bezug) throw new Error("Bezugsperson fehlt");
  const id = personNach(wahl);
  const [weg, zielId = "", familieId] = wahl.ziel.split(":");
  const da = baum.personen[id];
  if (weg === "da" && !da) throw new Error("Zielperson fehlt");

  const gewaehlt = aenderungen(f, da, hochzeitsfamilie(baum, stand, f, da?.id), bezug).filter((z) => wahl.zeilen.has(z.id));
  const anfang = da ?? { ...neuePerson({ vorname: f.vorname, nachname: f.nachname, geschlecht: geschlechtVon(f) }, wer), id };
  const mit = mitKirchenbuch(gewaehlt.reduce((p, z) => z.person?.(p) ?? p, anfang), kirchenbuecher(f));
  const zeilen = quellenzeilen(f).filter((z) => !mit.vertraulich?.includes(z));
  const person = zeilen.length ? { ...mit, vertraulich: [mit.vertraulich, ...zeilen].filter(Boolean).join("\n") } : mit;
  let neu = speicherePerson(baum, person, wer);

  const { art } = f.rolle ? ROLLEN[f.rolle] : { art: undefined };
  const jetzt = neu.personen[bezug.id]!;
  const verbunden =
    art === undefined ? true
    : art === "elternteil" ? elternVon(neu, jetzt).some((p) => p.id === id)
    : art === "partner" ? familienVon(neu, jetzt).some((x) => partnerIn(neu, x, jetzt)?.id === id)
    : art === "kind" ? familienVon(neu, jetzt).some((x) => x.kinderIds.includes(id))
    : !!jetzt.elternFamilieId && person.elternFamilieId === jetzt.elternFamilieId;
  if (!verbunden) {
    if (art === "elternteil" && familieId) neu = verknuepfe(neu, id, jetzt, "kind", wer, familieId);
    else if (istElternteil(f)) neu = verknuepfe(neu, bezug.id, person, f.rolle, wer);
    else if (art === "partner") neu = verknuepfe(neu, bezug.id, person, "partner", wer);
    else if (weg === "neu-bei") neu = verknuepfe(neu, zielId, person, "kind", wer);
    else if (art === "geschwister") neu = verknuepfeGeschwister(neu, bezug.id, person, wer);
    else neu = verknuepfe(neu, bezug.id, person, "kind", wer, weg === "neu" && zielId ? zielId : jetzt.familienIds.length === 1 ? jetzt.familienIds[0] : undefined);
  }

  const familie = hochzeitsfamilie(neu, stand, f, id);
  const getraut = familie && gewaehlt.reduce((x, z) => z.familie?.(x) ?? x, familie);
  if (getraut && getraut !== familie) {
    neu = aendereFamilie(neu, familie.id, { ereignisse: getraut.ereignisse, notiz: familie.notiz, kinderIds: familie.kinderIds, entfernt: [] }, wer);
  }
  // Zuletzt, denn das Verknüpfen hat ihn vielleicht schon geändert.
  const amBezug = gewaehlt.filter((z) => z.bezug);
  return amBezug.length ? speicherePerson(neu, amBezug.reduce((p, z) => z.bezug!(p), neu.personen[bezug.id]!), wer) : neu;
}

/** Alle Links in einem Schritt, damit auch „Rückgängig“ nur einer ist. Texte kommen mit, wenn sie im Fund stehen (`mitTexten`). */
export const uebernimmLinks = (baum: Stammbaum, stand: Fundstand, links: readonly Linkfund[], wer: Urheber): Stammbaum =>
  links.reduce((b, { fund, person }) => uebernimmFund(b, stand, fund, { ziel: `da:${person.id}`, zeilen: new Set(textzeilen(fund, b.personen[person.id], undefined).map((z) => z.id)), neueId: person.id }, wer), baum);

export const entscheide = (stand: Fundstand, id: string, e: Entscheidung | undefined): Fundstand => {
  const entscheidungen = { ...stand.entscheidungen };
  if (e) entscheidungen[id] = e;
  else delete entscheidungen[id];
  return { ...stand, entscheidungen };
};

export const ordneZu = (stand: Fundstand, schluessel: string, personId: string): Fundstand => ({ ...stand, zuordnung: { ...stand.zuordnung, [schluessel]: personId } });

// --- Skizze ---

export interface Kaestchen {
  name: string;
  jahre?: string;
  /** „neu“: dieser Fund, „fund“: ein anderer, noch nicht entschiedener, „leer“: niemand bekannt. */
  art: "da" | "neu" | "fund" | "leer";
  geschlecht: Geschlecht;
}

/** Wo der Fund im Stammbaum stünde: Eltern oben, Kinder unten. */
export function skizze(baum: Stammbaum, stand: Fundstand, f: Fund): { oben: Kaestchen[]; unten: Kaestchen[] } | undefined {
  if (!f.rolle || !f.zu) return undefined;
  const ausPerson = (p: Person): Kaestchen => ({ name: kurzName(p), jahre: lebensjahre(p), art: "da", geschlecht: p.geschlecht });
  const ausFund = (x: Fund, art: "neu" | "fund"): Kaestchen => ({ name: fundname(x), jahre: lebensjahre(alsPerson(x)), art, geschlecht: geschlechtVon(x) });
  const person = personZu(baum, stand, f.zu).person;
  const [vorher, bekannt] = [stand.funde.find((x) => x.id === f.zu), stand.bekannte[f.zu]];
  const bezug: Kaestchen = person ? ausPerson(person) : vorher ? ausFund(vorher, "fund") : { name: bekannt ? [bekannt.vorname, bekannt.nachname].filter(Boolean).join(" ") : "Unbekannt", art: "da", geschlecht: bekannt?.geschlecht ?? "u" };
  const neu = ausFund(f, "neu");
  const eltern = person ? elternVon(baum, person) : [];
  const platz = (rolle: "vater" | "mutter"): Kaestchen => {
    if (f.rolle === rolle) return neu;
    const { geschlecht } = ROLLEN[rolle];
    const da = eltern.find((e) => e.geschlecht === geschlecht);
    if (da) return ausPerson(da);
    const anderer = stand.funde.find((x) => x.zu === f.zu && x.rolle === rolle && !["verworfen", "entfallen"].includes(lageVon(baum, stand, x)));
    return anderer ? ausFund(anderer, "fund") : { name: rolle === "vater" ? "Vater unbekannt" : "Mutter unbekannt", art: "leer", geschlecht };
  };
  switch (ROLLEN[f.rolle].art) {
    case "elternteil": return { oben: [platz("vater"), platz("mutter")], unten: [bezug] };
    case "geschwister": return { oben: [platz("vater"), platz("mutter")], unten: [bezug, neu] };
    case "partner": return { oben: [bezug, neu], unten: [] };
    case "kind": return { oben: [bezug], unten: [neu] };
  }
}
