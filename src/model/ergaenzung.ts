import { elternVon, ereignis, familienVon, kinderVon, kurzName, lebtVielleicht, partnerIn } from "@/model/abfragen";
import { aendereFamilie, neueId, neuePerson, speicherePerson, verknuepfe, type Urheber } from "@/model/bearbeiten";
import { leseDatum, zeigeDatum } from "@/model/datum";
import { liesNochJemand, ROLLEN, uebernimmNochJemand, vorschlagNochJemand, type NochJemand } from "@/model/nochjemand";
import { gleicherVorname } from "@/model/suche";
import type { Datum, Ereignis, EreignisArt, Geschlecht, Person, Stammbaum } from "@/model/typen";

export const FELDER = {
  geburtsname: "Geburtsname",
  geburtsdatum: "Geburtsdatum",
  geburtsort: "Geburtsort",
  sterbedatum: "Sterbedatum",
  sterbeort: "Sterbeort",
  wohnort: "Wohnort",
  beruf: "Beruf",
  ausbildung: "Ausbildung",
  geschichte: "Lebensgeschichte",
} as const;
export type Feld = keyof typeof FELDER;

/** Was ein Verwandter zu sehen bekommt: Namen und Fragen, aber nichts, was schon im Stammbaum steht. */
export interface Formular {
  schemaVersion: 1;
  /** Öffentlicher Schlüssel für die Antwort. */
  schluessel: string;
  personen: Formularperson[];
}

export interface Formularperson {
  name: string;
  /** „Mutter“ oder „Großvater“; fehlt bei der Person, an die der Link geht. */
  wer?: string;
  verstorben: boolean;
  felder: Feld[];
  ehen: boolean;
  kinder: boolean;
  /** Fehlende Verwandte vorschlagen; fehlt bei Links aus früheren Fassungen. */
  nochJemand?: true;
}

export interface Ehe {
  vorname: string;
  nachname: string;
  geschlecht: Geschlecht;
  datum: string;
  ort: string;
}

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
  /** Kennungen der mitgeschickten Bilder. */
  fotos: string[];
}

export interface Antwort {
  schemaVersion: 1;
  zeit: string;
  /** In der Reihenfolge des Formulars. */
  personen: Personenantwort[];
  hinweis: string;
}

export const HOECHSTENS_FOTOS = 5;

const geburtsname = (p: Person) => p.weitereNamen?.find((n) => /^geb\.?\s/i.test(n));

/** Bisheriger Wert eines Felds, so wie ihn der Eigentümer liest. */
function bisher(p: Person, feld: Feld): string | undefined {
  const datum = (art: EreignisArt) => {
    const d = ereignis(p, art)?.datum;
    return d && zeigeDatum(d);
  };
  switch (feld) {
    case "geburtsname": return geburtsname(p)?.replace(/^geb\.?\s+/i, "");
    case "geburtsdatum": return datum("geburt");
    case "geburtsort": return ereignis(p, "geburt")?.ort;
    case "sterbedatum": return datum("tod");
    case "sterbeort": return ereignis(p, "tod")?.ort;
    case "wohnort": return ereignis(p, "wohnort")?.ort;
    case "beruf": return p.beruf;
    case "ausbildung": return p.ausbildung;
    case "geschichte": return p.notiz;
  }
}

/** Nur was fehlt. Nach Krankheiten und Todesursachen wird nie gefragt. */
export function fragenAn(baum: Stammbaum, person: Person, wer?: string): Formularperson {
  const verstorben = !lebtVielleicht(person);
  const familien = familienVon(baum, person);
  const felder = (Object.keys(FELDER) as Feld[]).filter((feld) => {
    if ((feld === "sterbedatum" || feld === "sterbeort") && !verstorben) return false;
    // Bei Männern ändert sich der Name mit der Heirat selten, die Frage würde eher verwirren.
    if (feld === "geburtsname" && person.geschlecht === "m") return false;
    return !bisher(person, feld);
  });
  const kinder = familien.flatMap((f) => kinderVon(baum, f));
  return {
    name: kurzName(person),
    ...(wer && { wer }),
    verstorben,
    felder,
    ehen: !familien.length || familien.some((f) => partnerIn(baum, f, person) && !(ereignis(f, "heirat")?.datum && ereignis(f, "heirat")?.ort)),
    kinder: !kinder.length || kinder.some((k) => !ereignis(k, "geburt")?.datum),
    nochJemand: true,
  };
}

export const hatFragen = (f: Formularperson) => f.felder.length > 0 || f.ehen || f.kinder;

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
  const alles = objekt(roh);
  if (alles.schemaVersion !== 1) throw new Error("Antwort einer anderen Fassung der App");
  return {
    schemaVersion: 1,
    zeit: text(alles.zeit),
    hinweis: text(alles.hinweis, GESCHICHTE),
    personen: liste(alles.personen, HOECHSTENS_ZEILEN).map((p) => {
      const felder = objekt(objekt(p).felder);
      return {
        felder: Object.fromEntries(
          (Object.keys(FELDER) as Feld[])
            .map((f) => [f, text(felder[f], f === "geschichte" ? GESCHICHTE : LAENGE)] as const)
            .filter(([, wert]) => wert),
        ),
        ehen: zeilen(objekt(p).ehen),
        kinder: zeilen(objekt(p).kinder),
        nochJemand: liste(objekt(p).nochJemand, HOECHSTENS_ZEILEN).flatMap((n) => liesNochJemand(objekt(n), text) ?? []),
        fotos: liste(objekt(p).fotos, HOECHSTENS_FOTOS).map((f) => text(f)),
      };
    }),
  };
}

export const ausgefuellt = (z: Ehe | Kind) => !!(z.vorname.trim() || z.nachname.trim() || z.datum.trim() || z.ort.trim());

export interface Ziel {
  /** Kennung der vorhandenen Familie oder Person, sonst „neu“ oder „neu:“ mit der Familie. */
  wert: string;
  name: string;
}

export type Vorschlag =
  | { id: string; art: "feld"; feld: Feld; neu: string }
  | { id: string; art: "ehe"; ehe: Ehe; ziele: Ziel[] }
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
    return bisher(person, feld) === wert ? [] : [{ id: feld, art: "feld", feld, neu }];
  });
  const ehen = antwort.ehen.map((ehe, i): Vorschlag => {
    const mit = familien.flatMap((f) => {
      const partner = partnerIn(baum, f, person);
      return partner ? [{ partner, ziel: { wert: f.id, name: `Ehe mit ${name(partner)}` } }] : [];
    });
    const da = zuerst(mit, ({ partner }) => gleicherVorname(partner.vorname, ehe.vorname));
    const neu = { wert: "neu", name: "Neue Partnerschaft" };
    // Ohne Namen ist bei nur einer Partnerschaft die gemeint, sonst zählt der Vorname.
    const bekannt = da[0] && (gleicherVorname(da[0].partner.vorname, ehe.vorname) || (!ehe.vorname && da.length === 1));
    const ziele = da.map((d) => d.ziel);
    return { id: `ehe${i}`, art: "ehe", ehe, ziele: bekannt ? [...ziele, neu] : [neu, ...ziele] };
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
  return [...felder, ...ehen, ...kinder, ...nochJemand];
}

const lebensangabe = (e: Ereignis | undefined) => [e?.datum && zeigeDatum(e.datum), e?.ort].filter(Boolean).join(" · ") || undefined;

/** Was jetzt an der Stelle steht, die der Vorschlag ändern würde. */
export function jetzigerWert(baum: Stammbaum, person: Person, { vorschlag, ziel }: Auswahl): string | undefined {
  if (vorschlag.art === "feld") return bisher(person, vorschlag.feld);
  if (!ziel || ziel.startsWith("neu") || vorschlag.art === "nochJemand") return undefined;
  if (vorschlag.art === "ehe") return lebensangabe(baum.familien[ziel] && ereignis(baum.familien[ziel], "heirat"));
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

function mitFeld(p: Person, feld: Feld, wert: string): Person {
  const datum = () => leseDatum(wert);
  switch (feld) {
    case "geburtsname": {
      const alt = geburtsname(p);
      return { ...p, weitereNamen: [`geb. ${wert.replace(/^geb\.?\s+/i, "")}`, ...(p.weitereNamen ?? []).filter((n) => n !== alt)] };
    }
    case "geburtsdatum": return { ...p, ereignisse: trageEin(p.ereignisse, "geburt", { datum: datum() }) };
    case "geburtsort": return { ...p, ereignisse: trageEin(p.ereignisse, "geburt", { ort: wert }) };
    case "sterbedatum": return { ...p, ereignisse: trageEin(p.ereignisse, "tod", { datum: datum() }) };
    case "sterbeort": return { ...p, ereignisse: trageEin(p.ereignisse, "tod", { ort: wert }) };
    case "wohnort": return { ...p, ereignisse: trageEin(p.ereignisse, "wohnort", { ort: wert }) };
    case "beruf": return { ...p, beruf: wert };
    case "ausbildung": return { ...p, ausbildung: wert };
    // Eine Geschichte, die inzwischen da ist, geht nie verloren.
    case "geschichte": return { ...p, notiz: p.notiz ? `${p.notiz}\n\n${wert}` : wert };
  }
}

/** Trägt nur ein, was ausgewählt ist. */
export function uebernimm(baum: Stammbaum, personId: string, auswahl: Auswahl[], wer: Urheber): Stammbaum {
  let stand = baum;
  const person = () => stand.personen[personId]!;
  if (!stand.personen[personId]) return baum;

  const felder = auswahl.flatMap(({ vorschlag: v }) => (v.art === "feld" ? [v] : []));
  if (felder.length) stand = speicherePerson(stand, felder.reduce((p, v) => mitFeld(p, v.feld, v.neu), person()), wer);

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
    const ereignisse = trageEin(familie.ereignisse, "heirat", { datum: leseDatum(v.ehe.datum), ort: v.ehe.ort });
    stand = aendereFamilie(stand, familieId, { ereignisse, notiz: familie.notiz, kinderIds: familie.kinderIds, entfernt: [] }, wer);
  }

  for (const { vorschlag: v, ziel } of auswahl) {
    if (v.art !== "kind") continue;
    const geburt = { datum: leseDatum(v.kind.datum), ort: v.kind.ort };
    const da = ziel ? stand.personen[ziel] : undefined;
    if (da) {
      stand = speicherePerson(stand, { ...da, ereignisse: trageEin(da.ereignisse, "geburt", geburt) }, wer);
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
