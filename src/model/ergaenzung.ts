import { elternVon, ereignis, familienVon, kinderVon, kurzName, lebtVielleicht, partnerIn } from "@/model/abfragen";
import { aendereFamilie, neueId, neuePerson, speicherePerson, verknuepfe, type Urheber } from "@/model/bearbeiten";
import { leseDatum, zeigeDatum } from "@/model/datum";
import { geburtsname, istGeburtsname, mitHeiratsnamen, namenstext, ohneZusatz, spaetererName } from "@/model/namen";
import { liesNochJemand, ROLLEN, uebernimmNochJemand, vorschlagNochJemand, type NochJemand } from "@/model/nochjemand";
import { gleicherVorname, vereinfache } from "@/model/suche";
import type { Datum, Ereignis, EreignisArt, Familie, Geschlecht, Person, Stammbaum } from "@/model/typen";

export const FELDER = {
  vorname: "Vorname",
  nachname: "Nachname",
  geburtsname: "Geburtsname",
  geburtsdatum: "Geburtsdatum",
  geburtsort: "Geburtsort",
  /** Einziger Wert: `JA`. Für „verstorben, Datum unbekannt“. */
  verstorben: "Verstorben",
  sterbedatum: "Sterbedatum",
  sterbeort: "Sterbeort",
  wohnort: "Wohnort",
  beruf: "Beruf",
  ausbildung: "Ausbildung",
  geschichte: "Lebensgeschichte",
} as const;
export type Feld = keyof typeof FELDER;

export const JA = "ja";

/** Was ein Verwandter zu sehen bekommt: Namen und Fragen, aber nichts, was schon im Stammbaum steht. */
export interface Formular {
  schemaVersion: 1;
  /** Öffentlicher Schlüssel für die Antwort. */
  schluessel: string;
  personen: Formularperson[];
}

export interface Formularperson {
  name: string;
  /** Für die Auswahl nach der Heirat; fehlt bei Links aus früheren Fassungen. */
  nachname?: string;
  /** „Mutter“ oder „Großvater“; fehlt bei der Person, an die der Link geht. */
  wer?: string;
  verstorben: boolean;
  felder: Feld[];
  ehen: boolean;
  kinder: boolean;
  /** Fehlende Verwandte vorschlagen; fehlt bei Links aus früheren Fassungen. */
  nochJemand?: true;
  /** Nach einer Scheidung fragen, weil es die Frage nach der Hochzeit nicht gibt; fehlt bei Links aus früheren Fassungen. */
  scheidung?: true;
  /** Die Hochzeit ist eingetragen, der Name danach nicht; fehlt bei Links aus früheren Fassungen. */
  nameDanach?: true;
}

/** Antwort „Wie bisher“. Kein Name, damit sie nie als solcher im Stammbaum landet. */
export const NAME_BLIEB = "=";

export interface Ehe {
  vorname: string;
  nachname: string;
  geschlecht: Geschlecht;
  datum: string;
  ort: string;
  /** Nachname der gefragten Person nach dieser Hochzeit, oder `NAME_BLIEB`; leer oder fehlend heißt nicht bekannt. */
  nameDanach?: string;
  partnerDanach?: string;
  /** Gilt auch ohne Datum und Ort. Ohne Angaben zur Hochzeit ist nur die Scheidung gemeint. */
  geschieden?: true;
  scheidungsdatum?: string;
  scheidungsort?: string;
  /** Von wem, wenn jemand die Partnerschaft im Stammbaum gewählt hat. */
  familieId?: string;
}

export const LEERE_ZEILE: Ehe = { vorname: "", nachname: "", geschlecht: "u", datum: "", ort: "" };

export interface Kind {
  vorname: string;
  nachname: string;
  geschlecht: Geschlecht;
  datum: string;
  ort: string;
}

export interface Personenantwort {
  felder: Partial<Record<Feld, string>>;
  ehen: Ehe[];
  kinder: Kind[];
  nochJemand: NochJemand[];
  /** Nachname nach einer schon eingetragenen Hochzeit, sonst wie bei `Ehe`. */
  nameDanach?: string;
  /**
   * Mit wem ausdrücklich keine Ehe besteht. Ein eigenes Feld und keine `Ehe`: Eine ältere Fassung beim Eigentümer
   * trüge die sonst als Hochzeit ein; so überliest sie es.
   */
  nichtVerheiratet?: { vorname: string; nachname: string };
  /** Kennungen der mitgeschickten Bilder. */
  fotos: string[];
}

export const leereAntwort = (): Personenantwort => ({ felder: {}, ehen: [], kinder: [], nochJemand: [], fotos: [] });

export interface Antwort {
  schemaVersion: 1;
  zeit: string;
  /** In der Reihenfolge des Formulars. */
  personen: Personenantwort[];
  hinweis: string;
  /** Nur bei einem Vorschlag aus dem Familien-Link: zu wem, von wem und woher. */
  personId?: string;
  von?: string;
  quelle?: string;
  /** Nur im Mitbau-Link: nimmt diesen früheren Brief zurück. */
  zurueck?: string;
}

export const HOECHSTENS_FOTOS = 5;
/** Bei einem Vorschlag aus dem Familien-Link: Den Link kann jemand Fremder haben. */
export const HOECHSTENS_FOTOS_GAST = 3;

/** Bisheriger Wert eines Felds, so wie ihn der Eigentümer liest. */
export function bisher(p: Person, feld: Feld): string | undefined {
  const datum = (art: EreignisArt) => {
    const d = ereignis(p, art)?.datum;
    return d && zeigeDatum(d);
  };
  switch (feld) {
    case "vorname": return p.vorname || undefined;
    case "nachname": return p.nachname || undefined;
    case "geburtsname": return geburtsname(p);
    case "geburtsdatum": return datum("geburt");
    case "geburtsort": return ereignis(p, "geburt")?.ort;
    case "verstorben": return ereignis(p, "tod") || ereignis(p, "begraebnis") ? JA : undefined;
    case "sterbedatum": return datum("tod");
    case "sterbeort": return ereignis(p, "tod")?.ort;
    case "wohnort": return ereignis(p, "wohnort")?.ort;
    case "beruf": return p.beruf;
    case "ausbildung": return p.ausbildung;
    case "geschichte": return p.notiz;
  }
}

/** Die Hochzeit steht da, aber nicht, wie die Person danach hieß. Männer wie beim Geburtsnamen nicht eigens fragen. */
function heiratsnameFehlt(p: Person, familien: Familie[]): boolean {
  if (p.geschlecht === "m" || !familien.some((f) => ereignis(f, "heirat")) || p.namen?.some((n) => n.anlass === "heirat")) return false;
  // „Anna Beispiel, geb. Muster“: Der Name im Stammbaum ist schon der spätere.
  const geboren = geburtsname(p);
  return !geboren || geboren === p.nachname;
}

/** Nur was fehlt. Nach Krankheiten und Todesursachen wird nie gefragt. */
export function fragenAn(baum: Stammbaum, person: Person, wer?: string): Formularperson {
  const verstorben = !lebtVielleicht(person);
  const familien = familienVon(baum, person);
  const felder = (Object.keys(FELDER) as Feld[]).filter((feld) => {
    // Den Namen nennt das Formular schon; berichtigen lässt er sich im Familien-Link.
    if (feld === "vorname" || feld === "nachname") return false;
    // Gefragt wird nur nach Verstorbenen und nach der Person selbst.
    if (feld === "verstorben") return false;
    if ((feld === "sterbedatum" || feld === "sterbeort") && !verstorben) return false;
    // Bei Männern ändert sich der Name mit der Heirat selten, die Frage würde eher verwirren.
    if (feld === "geburtsname" && person.geschlecht === "m") return false;
    return !bisher(person, feld);
  });
  const kinder = familien.flatMap((f) => kinderVon(baum, f));
  const partnerschaften = familien.filter((f) => partnerIn(baum, f, person));
  const ehen = !familien.length || partnerschaften.some((f) => !(ereignis(f, "heirat")?.datum && ereignis(f, "heirat")?.ort));
  return {
    name: kurzName(person),
    ...(ohneZusatz(person.nachname) && { nachname: ohneZusatz(person.nachname) }),
    ...(wer && { wer }),
    verstorben,
    felder,
    ehen,
    ...(!ehen && partnerschaften.some((f) => !ereignis(f, "scheidung")) && { scheidung: true }),
    kinder: !kinder.length || kinder.some((k) => !ereignis(k, "geburt")?.datum),
    nochJemand: true,
    ...(heiratsnameFehlt(person, familien) && { nameDanach: true }),
  };
}

export const hatFragen = (f: Formularperson) => f.felder.length > 0 || f.ehen || f.kinder || !!f.nameDanach;

const NAMEN: Record<Geschlecht, [string, string]> = {
  m: ["Vater", "Großvater"],
  w: ["Mutter", "Großmutter"],
  u: ["Elternteil", "Großelternteil"],
};

/** Verstorbene Eltern und Großeltern, zu denen noch etwas fehlt. Lebende fragt man besser selbst. */
export function mitAusfuellbare(baum: Stammbaum, person: Person): { person: Person; wer: string }[] {
  const eltern = elternVon(baum, person);
  const kandidaten = [
    ...eltern.map((p) => ({ person: p, wer: NAMEN[p.geschlecht][0] })),
    ...eltern.flatMap((e) => elternVon(baum, e)).map((p) => ({ person: p, wer: NAMEN[p.geschlecht][1] })),
  ];
  const gesehen = new Set<string>();
  return kandidaten.filter(({ person: p }) => {
    if (gesehen.has(p.id) || p.verborgen || lebtVielleicht(p) || !hatFragen(fragenAn(baum, p))) return false;
    gesehen.add(p.id);
    return true;
  });
}

const LAENGE = 200;
const GESCHICHTE = 20_000;
const HOECHSTENS_ZEILEN = 20;

export class AndereFassung extends Error {
  override name = "AndereFassung";
}

/** Die Antwort kommt von außen: nur Bekanntes übernehmen, Längen begrenzen. */
export function liesAntwort(roh: unknown): Antwort {
  const objekt = (w: unknown) => (typeof w === "object" && w !== null ? (w as Record<string, unknown>) : {});
  const liste = (w: unknown, n: number) => (Array.isArray(w) ? (w as unknown[]).slice(0, n) : []);
  const text = (w: unknown, n = LAENGE) => (typeof w === "string" ? w.trim().slice(0, n) : "");
  const zeile = (w: unknown): Kind & Ehe => {
    const o = objekt(w);
    return {
      vorname: text(o.vorname),
      nachname: text(o.nachname),
      geschlecht: o.geschlecht === "m" || o.geschlecht === "w" ? o.geschlecht : "u",
      datum: text(o.datum),
      ort: text(o.ort),
    };
  };
  const zeilen = (w: unknown) => liste(w, HOECHSTENS_ZEILEN).map(zeile).filter(ausgefuellt);
  const danach = <K extends "nameDanach" | "partnerDanach">(w: unknown, feld: K) => {
    const name = text(objekt(w)[feld]);
    return (name ? { [feld]: name } : {}) as Partial<Record<K, string>>;
  };
  const scheidung = (w: unknown): Partial<Ehe> => {
    const o = objekt(w);
    if (o.geschieden !== true) return {};
    const [datum, ort, familieId] = [text(o.scheidungsdatum), text(o.scheidungsort), text(o.familieId)];
    return { geschieden: true, ...(datum && { scheidungsdatum: datum }), ...(ort && { scheidungsort: ort }), ...(familieId && { familieId }) };
  };
  const ehen = (w: unknown) => liste(w, HOECHSTENS_ZEILEN).map((e): Ehe => ({ ...zeile(e), ...danach(e, "nameDanach"), ...danach(e, "partnerDanach"), ...scheidung(e) })).filter(ausgefuellt);
  const unverheiratet = (w: unknown): Pick<Personenantwort, "nichtVerheiratet"> => {
    const o = objekt(objekt(w).nichtVerheiratet);
    const mit = { vorname: text(o.vorname), nachname: text(o.nachname) };
    return mit.vorname || mit.nachname ? { nichtVerheiratet: mit } : {};
  };
  const alles = objekt(roh);
  if (alles.schemaVersion !== 1) throw new AndereFassung("Antwort einer anderen Fassung der App");
  const dazu = Object.fromEntries((["personId", "von", "quelle", "zurueck"] as const).map((f) => [f, text(alles[f])] as const).filter(([, wert]) => wert));
  return {
    schemaVersion: 1,
    ...dazu,
    zeit: text(alles.zeit),
    hinweis: text(alles.hinweis, GESCHICHTE),
    personen: liste(alles.personen, HOECHSTENS_ZEILEN).map((p) => {
      const felder = objekt(objekt(p).felder);
      return {
        felder: Object.fromEntries(
          (Object.keys(FELDER) as Feld[])
            .map((f) => [f, text(felder[f], f === "geschichte" ? GESCHICHTE : LAENGE)] as const)
            .filter(([f, wert]) => (f === "verstorben" ? wert === JA : wert)),
        ),
        ehen: ehen(objekt(p).ehen),
        ...danach(p, "nameDanach"),
        ...unverheiratet(p),
        kinder: zeilen(objekt(p).kinder),
        nochJemand: liste(objekt(p).nochJemand, HOECHSTENS_ZEILEN).flatMap((n) => liesNochJemand(objekt(n), text) ?? []),
        fotos: liste(objekt(p).fotos, HOECHSTENS_FOTOS).map((f) => text(f)),
      };
    }),
  };
}

const hatAngaben = (z: Ehe | Kind) => !!(z.vorname.trim() || z.nachname.trim() || z.datum.trim() || z.ort.trim());
export const ausgefuellt = (z: Ehe | Kind) => hatAngaben(z) || ("geschieden" in z && !!z.geschieden) || ("nameDanach" in z && !!z.nameDanach?.trim()) || ("partnerDanach" in z && !!z.partnerDanach?.trim());

export interface Ziel {
  /** Kennung der vorhandenen Familie oder Person, sonst „neu“ oder „neu:“ mit der Familie. */
  wert: string;
  name: string;
}

export type Vorschlag =
  | { id: string; art: "feld"; feld: Feld; neu: string }
  | { id: string; art: "ehe"; ehe: Ehe; ziele: Ziel[] }
  | {
      id: string;
      art: "scheidung";
      datum: string;
      ort: string;
      /** Von wem, soweit genannt. */
      von?: string;
      /** Wie bei „name“: Kennung des Vorschlags mit der Hochzeit. */
      zu?: string;
      ziele: Ziel[];
      /** Mehrere Partnerschaften kommen in Frage. */
      unklar?: true;
    }
  | {
      id: string;
      art: "name";
      name: string;
      wessen: "person" | "partner";
      /** Vorname der Partnerin oder des Partners. */
      von?: string;
      /** Datum aus der Antwort, falls die Hochzeit selbst keines hat. */
      datum?: string;
      /** Kennung des Vorschlags mit der Hochzeit; dessen Ziel gilt auch hier. */
      zu?: string;
      ziele: Ziel[];
    }
  | { id: string; art: "unverheiratet"; mit: string; ziele: Ziel[] }
  | { id: string; art: "kind"; kind: Kind; ziele: Ziel[] }
  | { id: string; art: "nochJemand"; wer: NochJemand; ziele: Ziel[]; aehnliche: Person[] };

/** Ein Vorschlag, wie ihn der Eigentümer bestätigt. */
export interface Auswahl {
  vorschlag: Vorschlag;
  ziel?: string;
  /** Neu eingetragene Person vor Gästen verbergen. */
  verborgen?: boolean;
}

const zuerst = <T>(liste: T[], passt: (t: T) => boolean) => [...liste.filter(passt), ...liste.filter((t) => !passt(t))];

/** Alles, was sich vom Stammbaum unterscheidet. Das wahrscheinlichste Ziel steht jeweils vorn. */
export function vorschlaege(baum: Stammbaum, person: Person, antwort: Personenantwort): Vorschlag[] {
  const familien = familienVon(baum, person);
  const name = (p: Person | undefined) => (p ? kurzName(p) : "Unbekannt");
  const felder = Object.entries(antwort.felder).flatMap(([f, neu]): Vorschlag[] => {
    const feld = f as Feld;
    const wert = feld.endsWith("datum") ? zeigeDatum(leseDatum(neu)!) : neu;
    // Mit Datum oder Ort versteht sich das von selbst.
    if (feld === "verstorben" && (antwort.felder.sterbedatum || antwort.felder.sterbeort)) return [];
    return bisher(person, feld) === wert ? [] : [{ id: feld, art: "feld", feld, neu }];
  });
  const mit = familien.flatMap((f) => {
    const partner = partnerIn(baum, f, person);
    return partner ? [{ partner, ziel: { wert: f.id, name: `Ehe mit ${name(partner)}` } }] : [];
  });
  // „Wie bisher“ und was schon so dasteht, ist kein Vorschlag.
  const neuerName = (n: string | undefined, bisheriger: string) => (n && n !== NAME_BLIEB && vereinfache(n) !== vereinfache(bisheriger) ? n : undefined);
  const heute = (p: Person) => spaetererName(p) ?? p.nachname;
  const nachHeirat = (id: string, n: string | undefined, dazu: { datum?: string; zu?: string; ziele?: Ziel[] } = {}): Vorschlag[] => {
    const neu = neuerName(n, heute(person));
    // Ohne eingetragene Partnerschaft lässt sich der Name trotzdem festhalten.
    const eigene = mit.length ? mit.map((m) => m.ziel) : [{ wert: "neu", name: "Ohne Hochzeit" }];
    return neu ? [{ id, art: "name", wessen: "person", name: neu, ziele: eigene, ...dazu }] : [];
  };
  const ehen = antwort.ehen.flatMap((ehe, i): Vorschlag[] => {
    const gewaehlt = mit.find((m) => m.ziel.wert === ehe.familieId);
    const gemeint = (m: (typeof mit)[number]) => (gewaehlt ? m === gewaehlt : gleicherVorname(m.partner.vorname, ehe.vorname));
    const da = zuerst(mit, gemeint);
    const neu = { wert: "neu", name: "Neue Partnerschaft" };
    // Ohne Namen ist bei nur einer Partnerschaft die gemeint, sonst zählt der Vorname.
    const bekannt = da[0] && (gemeint(da[0]) || (!ehe.vorname && da.length === 1));
    const vorhandene = da.map((d) => d.ziel);
    const id = `ehe${i}`;
    // „Geschieden von Ingrid“: Der Name sagt dann nur, um wen es geht, und zur Hochzeit ist nichts gemeldet.
    const nurScheidung = !!ehe.geschieden && !ehe.datum && !ehe.ort;
    const hochzeit = nurScheidung ? !bekannt && (hatAngaben(ehe) || !mit.length) : hatAngaben(ehe);
    const ziele = !hochzeit ? vorhandene : bekannt ? [...vorhandene, neu] : [neu, ...vorhandene];
    const dazu = { ...(ehe.datum && { datum: ehe.datum }), ...(hochzeit && { zu: id, ziele }) };
    const partner = bekannt || (!hochzeit && da.length === 1) ? da[0]!.partner : undefined;
    const partnerName = neuerName(ehe.partnerDanach, partner ? heute(partner) : ehe.nachname);
    const von = ehe.vorname || partner?.vorname;
    const familie = bekannt ? baum.familien[da[0]!.ziel.wert] : undefined;
    const geschieden = ehe.geschieden && !(familie && scheidungSteht(familie, ehe));
    return [
      ...(hochzeit ? [{ id, art: "ehe" as const, ehe, ziele }] : []),
      ...(geschieden
        ? [{
            id: `${id}-scheidung`, art: "scheidung" as const, datum: ehe.scheidungsdatum ?? "", ort: ehe.scheidungsort ?? "", ziele,
            ...(von && { von }), ...(hochzeit && { zu: id }), ...(!hochzeit && !bekannt && { unklar: true as const }),
          }]
        : []),
      ...nachHeirat(`${id}-name`, ehe.nameDanach, dazu),
      ...(partnerName ? [{ id: `${id}-partner`, art: "name" as const, wessen: "partner" as const, name: partnerName, ...(von && { von }), ziele, ...dazu }] : []),
    ];
  });
  const kinder = antwort.kinder.map((kind, i): Vorschlag => {
    const da = zuerst(familien.flatMap((f) => kinderVon(baum, f)), (k) => gleicherVorname(k.vorname, kind.vorname));
    const neu = familien.length
      ? familien.map((f) => ({ wert: `neu:${f.id}`, name: `Neues Kind mit ${name(partnerIn(baum, f, person))}` }))
      : [{ wert: "neu", name: "Neues Kind" }];
    const ziele = da.map((k) => ({ wert: k.id, name: `${kurzName(k)}, schon eingetragen` }));
    return { id: `kind${i}`, art: "kind", kind, ziele: da[0] && gleicherVorname(da[0].vorname, kind.vorname) ? [...ziele, ...neu] : [...neu, ...ziele] };
  });
  const nochJemand = antwort.nochJemand.map((n, i): Vorschlag => ({ id: `noch${i}`, art: "nochJemand", wer: n, ...vorschlagNochJemand(baum, person, n) }));
  const ohneEhe = antwort.nichtVerheiratet;
  // Steht schon etwas zur Ehe da, gilt das; ein „Nein“ löscht nie eine Hochzeit.
  const offene = ohneEhe ? mit.filter(({ partner, ziel }) => {
    const f = baum.familien[ziel.wert]!;
    return !f.unverheiratet && !ereignis(f, "heirat") && !ereignis(f, "scheidung")
      && (ohneEhe.vorname ? gleicherVorname(partner.vorname, ohneEhe.vorname) : vereinfache(partner.nachname) === vereinfache(ohneEhe.nachname));
  }) : [];
  const unverheiratet: Vorschlag[] = offene.length ? [{ id: "unverheiratet", art: "unverheiratet", mit: name(offene[0]!.partner), ziele: offene.map((m) => ({ ...m.ziel, name: `Mit ${name(m.partner)}` })) }] : [];
  return [...felder, ...ehen, ...unverheiratet, ...nachHeirat("nameDanach", antwort.nameDanach), ...kinder, ...nochJemand];
}

/** Steht die Scheidung schon genau so da, gibt es nichts vorzuschlagen. */
function scheidungSteht(familie: Familie, { scheidungsdatum, scheidungsort }: Ehe): boolean {
  const da = ereignis(familie, "scheidung");
  const datum = leseDatum(scheidungsdatum ?? "");
  return !!da && (!datum || (!!da.datum && zeigeDatum(da.datum) === zeigeDatum(datum))) && (!scheidungsort || scheidungsort === da.ort);
}

const lebensangabe = (e: Ereignis | undefined) => [e?.datum && zeigeDatum(e.datum), e?.ort].filter(Boolean).join(" · ") || undefined;

/** Was jetzt an der Stelle steht, die der Vorschlag ändern würde. */
export function jetzigerWert(baum: Stammbaum, person: Person, { vorschlag, ziel }: Auswahl): string | undefined {
  if (vorschlag.art === "feld") return bisher(person, vorschlag.feld);
  if (vorschlag.art === "name") {
    const familie = ziel ? baum.familien[ziel] : undefined;
    const p = vorschlag.wessen === "person" ? person : familie && partnerIn(baum, familie, person);
    return namenstext(p?.namen?.filter((n) => n.anlass === "heirat").at(-1)) || undefined;
  }
  if (!ziel || ziel.startsWith("neu") || vorschlag.art === "nochJemand") return undefined;
  if (vorschlag.art === "unverheiratet") return undefined;
  if (vorschlag.art === "ehe") return lebensangabe(baum.familien[ziel] && ereignis(baum.familien[ziel], "heirat"));
  if (vorschlag.art === "scheidung") {
    const da = baum.familien[ziel] && ereignis(baum.familien[ziel], "scheidung");
    return da && (lebensangabe(da) ?? "Geschieden");
  }
  return lebensangabe(baum.personen[ziel] && ereignis(baum.personen[ziel], "geburt"));
}

/** Datum und Ort in ein vorhandenes Ereignis eintragen oder eines anlegen; was nicht genannt ist, bleibt. */
export function trageEin(ereignisse: Ereignis[], art: EreignisArt, neu: { datum?: Datum; ort?: string }): Ereignis[] {
  const werte = { ...(neu.datum && { datum: neu.datum }), ...(neu.ort && { ort: neu.ort }) };
  if (!Object.keys(werte).length) return ereignisse;
  const stelle = ereignisse.findIndex((e) => e.art === art);
  if (stelle >= 0) return ereignisse.map((e, i) => (i === stelle ? { ...e, ...werte } : e));
  return [...ereignisse, { id: neueId("e"), art, ...werte }];
}

/** Wie `trageEin`, aber auch ohne Datum und Ort eine Angabe: „verstorben“ oder „geschieden, Näheres unbekannt“. */
export function trageSicherEin(ereignisse: Ereignis[], art: EreignisArt, neu: { datum?: Datum; ort?: string } = {}): Ereignis[] {
  const mit = trageEin(ereignisse, art, neu);
  return mit.some((e) => e.art === art) ? mit : [...mit, { id: neueId("e"), art }];
}

function mitFeld(p: Person, feld: Feld, wert: string): Person {
  const datum = () => leseDatum(wert);
  switch (feld) {
    case "vorname": return { ...p, vorname: wert };
    case "nachname": return { ...p, nachname: wert };
    case "geburtsname": {
      const alt = p.weitereNamen?.find(istGeburtsname);
      return { ...p, weitereNamen: [`geb. ${wert.replace(/^geb\.?\s+/i, "")}`, ...(p.weitereNamen ?? []).filter((n) => n !== alt)] };
    }
    case "geburtsdatum": return { ...p, ereignisse: trageEin(p.ereignisse, "geburt", { datum: datum() }) };
    case "geburtsort": return { ...p, ereignisse: trageEin(p.ereignisse, "geburt", { ort: wert }) };
    case "verstorben": return { ...p, ereignisse: trageSicherEin(p.ereignisse, "tod") };
    case "sterbedatum": return { ...p, ereignisse: trageEin(p.ereignisse, "tod", { datum: datum() }) };
    case "sterbeort": return { ...p, ereignisse: trageEin(p.ereignisse, "tod", { ort: wert }) };
    case "wohnort": return { ...p, ereignisse: trageEin(p.ereignisse, "wohnort", { ort: wert }) };
    case "beruf": return { ...p, beruf: wert };
    case "ausbildung": return { ...p, ausbildung: wert };
    // Eine Geschichte, die inzwischen da ist, geht nie verloren.
    case "geschichte": return { ...p, notiz: p.notiz ? `${p.notiz}\n\n${wert}` : wert };
  }
}

/** Was beim Namen noch fehlt, aus einer Antwort dazu; Vorhandenes bleibt. */
export function mitNamensluecken(p: Person, { vorname, nachname, geschlecht = "u" }: { vorname: string; nachname: string; geschlecht?: Geschlecht }): Person {
  const neu = {
    ...(!p.vorname.trim() && vorname.trim() && { vorname: vorname.trim() }),
    ...(!p.nachname.trim() && nachname.trim() && { nachname: nachname.trim() }),
    ...(p.geschlecht === "u" && geschlecht !== "u" && { geschlecht }),
  };
  return Object.keys(neu).length ? { ...p, ...neu } : p;
}

/** Trägt nur ein, was ausgewählt ist. */
export function uebernimm(baum: Stammbaum, personId: string, auswahl: Auswahl[], wer: Urheber): Stammbaum {
  let stand = baum;
  const person = () => stand.personen[personId]!;
  if (!stand.personen[personId]) return baum;

  const felder = auswahl.flatMap(({ vorschlag: v }) => (v.art === "feld" ? [v] : []));
  if (felder.length) stand = speicherePerson(stand, felder.reduce((p, v) => mitFeld(p, v.feld, v.neu), person()), wer);

  const familieZu = new Map<string, string>();
  // Ehen vor Kindern, damit ein Kind zu einer eben eingetragenen Partnerschaft kommt.
  for (const { vorschlag: v, ziel } of auswahl) {
    if (v.art !== "ehe") continue;
    let familieId = ziel;
    if (!familieId || familieId === "neu") {
      const { vorname, nachname, geschlecht } = v.ehe;
      const vorher = new Set(person().familienIds);
      stand = verknuepfe(stand, personId, neuePerson({ vorname, nachname, geschlecht }, wer), "partner", wer);
      familieId = person().familienIds.find((id) => !vorher.has(id))!;
    }
    const familie = stand.familien[familieId];
    if (!familie) continue;
    familieZu.set(v.id, familieId);
    const partner = partnerIn(stand, familie, person());
    const benannt = partner && mitNamensluecken(partner, v.ehe);
    if (benannt && benannt !== partner) stand = speicherePerson(stand, benannt, wer);
    const mitAngaben = trageEin(familie.ereignisse, "heirat", { datum: leseDatum(v.ehe.datum), ort: v.ehe.ort });
    // „Verheiratet, Näheres unbekannt“ ist auch eine Angabe.
    const ereignisse = mitAngaben.some((e) => e.art === "heirat") ? mitAngaben : [{ id: neueId("e"), art: "heirat" as const }, ...mitAngaben];
    stand = aendereFamilie(stand, familieId, { ereignisse, notiz: familie.notiz, kinderIds: familie.kinderIds, entfernt: [] }, wer);
  }

  for (const { vorschlag: v, ziel } of auswahl) {
    if (v.art !== "scheidung") continue;
    const familie = stand.familien[(v.zu && familieZu.get(v.zu)) ?? ziel ?? ""];
    if (!familie) continue;
    const ereignisse = trageSicherEin(familie.ereignisse, "scheidung", { datum: leseDatum(v.datum), ort: v.ort });
    stand = aendereFamilie(stand, familie.id, { ereignisse, notiz: familie.notiz, kinderIds: familie.kinderIds, entfernt: [] }, wer);
  }

  for (const { vorschlag: v, ziel } of auswahl) {
    const familie = v.art === "unverheiratet" ? stand.familien[ziel ?? ""] : undefined;
    if (!familie || ereignis(familie, "heirat") || ereignis(familie, "scheidung")) continue;
    stand = aendereFamilie(stand, familie.id, { ereignisse: familie.ereignisse, notiz: familie.notiz, kinderIds: familie.kinderIds, entfernt: [], unverheiratet: true }, wer);
  }

  // Nach den Ehen, damit das Datum der Hochzeit und neue Partner schon da sind.
  for (const { vorschlag: v, ziel } of auswahl) {
    if (v.art !== "name") continue;
    const familie = stand.familien[(v.zu && familieZu.get(v.zu)) ?? ziel ?? ""];
    const p = v.wessen === "person" ? person() : familie && partnerIn(stand, familie, person());
    if (!p) continue;
    const datum = (familie && ereignis(familie, "heirat")?.datum) ?? (v.datum ? leseDatum(v.datum) : undefined);
    const mit = mitHeiratsnamen(p, { id: neueId("n"), name: v.name, anlass: "heirat", ...(datum && { datum }) });
    if (mit !== p) stand = speicherePerson(stand, mit, wer);
  }

  for (const { vorschlag: v, ziel } of auswahl) {
    if (v.art !== "kind") continue;
    const geburt = { datum: leseDatum(v.kind.datum), ort: v.kind.ort };
    const da = ziel ? stand.personen[ziel] : undefined;
    if (da) {
      stand = speicherePerson(stand, { ...mitNamensluecken(da, v.kind), ereignisse: trageEin(da.ereignisse, "geburt", geburt) }, wer);
      continue;
    }
    const { vorname, nachname, geschlecht } = v.kind;
    const kind = neuePerson({ vorname, nachname, geschlecht, ereignisse: trageEin([], "geburt", geburt) }, wer);
    const familien = person().familienIds;
    const familieId = ziel?.startsWith("neu:") ? ziel.slice(4) : familien.length === 1 ? familien[0] : undefined;
    stand = verknuepfe(stand, personId, kind, "kind", wer, familieId);
  }

  const reihe = ["elternteil", "partner", "geschwister", "kind"];
  // Eltern und Partner zuerst, damit Geschwister und Kinder in deren Familie kommen.
  const nochJemand = auswahl.flatMap(({ vorschlag: v, ...a }) => (v.art === "nochJemand" && a.ziel ? [{ ...a, wer: v.wer, ziel: a.ziel }] : []));
  for (const n of nochJemand.sort((a, b) => reihe.indexOf(ROLLEN[a.wer.rolle].art) - reihe.indexOf(ROLLEN[b.wer.rolle].art))) {
    stand = uebernimmNochJemand(stand, personId, n.wer, n.ziel, !!n.verborgen, wer);
  }
  return stand;
}
