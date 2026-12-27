import { DriveFehler } from "@/drive/anmeldung";
import { inDenPapierkorb, inhalt, inhaltRoh, JSON_ART, ladeHoch, suche } from "@/drive/dateien";
import { briefkasten, BriefkastenFehler } from "@/lib/briefkasten";
import { entpackeAntwort } from "@/lib/ergaenzungspaket";
import type { Schlitz } from "@/lib/paket";
import { entsiegle, istGeheimnis, kennungAus, neuesGeheimnis, neuesPaar, verschliesseBitte } from "@/lib/umschlag";
import type { Neuigkeit } from "@/model/beitrag";
import type { Entscheidung, Mitbauer, Sendung } from "@/model/mitbau";
import { AndereFassung, type Antwort, type Formular, type Formularperson } from "@/model/ergaenzung";

/**
 * Bitten um Ergänzung samt privaten Schlüsseln, damit der Eigentümer Antworten auf jedem Gerät öffnen kann. Wer den
 * Ordner öffnen darf, sieht dort ohnehin den ganzen Stammbaum.
 */
const LISTE = "ergaenzungen.json";
const TAG = 24 * 60 * 60 * 1000;
/** Wie im Briefkasten: so lange gilt ein Link, und so lange wartet dort eine Antwort. */
const FRIST = 30 * TAG;

export interface Anfrage {
  /** Teil des Links; daraus folgen Kennung und Schlüssel. */
  geheim: string;
  /** In der Reihenfolge des Formulars; die erste ist die gefragte Person. */
  personIds: string[];
  erstellt: string;
  /** Bis dahin lässt sich der Link öffnen. */
  endet: string;
  privat: JsonWebKey;
  /** Verschlüsselte Antwort, abgeholt und in Drive abgelegt. */
  antwort?: { dateiId: string; zeit: string; geleert?: true };
  /** Angesehen und übernommen oder verworfen. Danach noch 30 Tage nachzulesen. */
  erledigt?: string;
  /** Vorschlag aus einem Familien-Link statt Antwort auf eine Bitte; `geheim` ist dann die Kennung des Briefs. */
  /** `mitbau`: kommt über den Mitbau-Link dieser Person. */
  vorschlag?: { von?: string; postfach: string; mitbau?: Mitbauer };
  /** Nur beim Mitbau-Link: je Angabe, was schon entschieden ist. */
  entschieden?: Record<string, Entscheidung>;
  /** Der Absender hat es selbst zurückgezogen. */
  zurueckgenommen?: true;
}

/** Schlitz im Briefkasten für die Gäste eines Familien-Links. */
export interface Postfach {
  /** Kennung des Links, siehe `kennungVon`; fehlt beim Link für alles. */
  zweig?: string;
  mitbau?: Mitbauer;
  /** Nur beim Mitbau-Link: Vorgeschlagene, die es schon gab, mit ihrer Kennung im Stammbaum. */
  gleich?: Record<string, string>;
  kennung: string;
  oeffentlich: string;
  privat: JsonWebKey;
  /** Zuletzt beim Briefkasten angelegt oder verlängert. */
  erneuert: string;
  /** Abgeschaltet: nimmt nichts mehr an, wird aber noch geleert. */
  geschlossen?: string;
}

/** Für „Neu in der Familie“; `brief` nur hier, zum Entfernen. */
export type Beitragsvermerk = Neuigkeit & { brief: string };

export interface Ergaenzungen {
  schemaVersion: 1;
  /** Zugang zum Briefkasten, derselbe wie in den Einstellungen bei Cloudflare. */
  code?: string;
  anfragen: Anfrage[];
  postfaecher?: Postfach[];
  /** Übernommene Vorschläge von Gästen, die ältesten zuerst. */
  neuigkeiten?: Beitragsvermerk[];
}

export interface NeueAnfrage {
  personIds: string[];
  formular: Formularperson[];
}

export interface OffeneAntwort {
  anfrage: Anfrage;
  antwort: Antwort;
  fotos: Map<string, Blob>;
}

export const wartet = (a: Anfrage) => !!a.antwort && !a.erledigt;
/** Eine Antwort oder ein einzelner Vorschlag; was über einen Mitbau-Link kommt, hat eine eigene Seite. */
export const wartetEinzeln = (a: Anfrage) => wartet(a) && !a.vorschlag?.mitbau;
export const abgelaufen = (a: Anfrage) => !a.antwort && Date.parse(a.endet) < Date.now();

const LEER: Ergaenzungen = { schemaVersion: 1, anfragen: [] };

async function lies(ordner: string): Promise<{ id?: string; stand: Ergaenzungen }> {
  const [datei] = await suche({ name: LISTE, ordner });
  if (!datei) return { stand: LEER };
  const stand = JSON.parse(await inhalt(datei.id)) as Ergaenzungen;
  if (stand.schemaVersion !== 1) throw new Error("Ergänzungen einer neueren Fassung der App");
  return { id: datei.id, stand };
}

export const lade = async (ordner: string): Promise<Ergaenzungen> => (await lies(ordner)).stand;

// Hintereinander, damit sich Abholen im Hintergrund und Tippen im Fenster nicht überschreiben.
let schlange: Promise<unknown> = Promise.resolve();

/** Liest unmittelbar davor neu, falls ein anderes Gerät etwas geändert hat. */
function aendere(ordner: string, wandle: (stand: Ergaenzungen) => Ergaenzungen): Promise<Ergaenzungen> {
  const arbeit = schlange.then(async () => {
    const { id, stand } = await lies(ordner);
    const neu = wandle(stand);
    if (neu !== stand) await ladeHoch(id ? {} : { name: LISTE, parents: [ordner] }, JSON.stringify(neu), JSON_ART, id);
    return neu;
  });
  schlange = arbeit.catch(() => {});
  return arbeit;
}

const mitAnfrage = (stand: Ergaenzungen, geheim: string, felder: Partial<Anfrage>): Ergaenzungen => ({
  ...stand,
  anfragen: stand.anfragen.map((a) => (a.geheim === geheim ? { ...a, ...felder } : a)),
});

export async function verbinde(ordner: string, code: string): Promise<Ergaenzungen> {
  await briefkasten.pruefeCode(code);
  return aendere(ordner, (stand) => ({ ...stand, code }));
}

export async function bitte(ordner: string, { personIds, formular }: NeueAnfrage): Promise<Anfrage> {
  const { code } = await lade(ordner);
  if (!code) throw new BriefkastenFehler("code");
  const geheim = neuesGeheimnis();
  const { oeffentlich, privat } = await neuesPaar();
  const jetzt = Date.now();
  const anfrage: Anfrage = { geheim, personIds, privat, erstellt: new Date(jetzt).toISOString(), endet: new Date(jetzt + FRIST).toISOString() };
  // Zuerst den privaten Schlüssel sichern: Ohne ihn wäre eine Antwort für immer unlesbar.
  await aendere(ordner, (stand) => ({ ...stand, anfragen: [...stand.anfragen, anfrage] }));
  const inhalt: Formular = { schemaVersion: 1, schluessel: oeffentlich, personen: formular };
  try {
    const daten = await verschliesseBitte(new TextEncoder().encode(JSON.stringify(inhalt)), geheim);
    await briefkasten.legeBitte(await kennungAus(geheim), daten, code);
  } catch (e) {
    await aendere(ordner, (stand) => ({ ...stand, anfragen: stand.anfragen.filter((a) => a.geheim !== geheim) }));
    throw e;
  }
  return anfrage;
}

/** Holt Antworten ab. Gelöscht wird im Briefkasten erst, wenn die Antwort sicher in Drive liegt. */
export async function hole(ordner: string): Promise<Ergaenzungen> {
  const anfang = await raeumeAuf(ordner);
  const { code } = anfang;
  if (!code) return anfang;
  for (const a of anfang.anfragen) {
    if (a.vorschlag) continue;
    // Kurz vor Ablauf kann noch eine Antwort gekommen sein, die ihrerseits 30 Tage wartet.
    if (a.erledigt || a.antwort?.geleert || Date.parse(a.endet) + FRIST < Date.now()) continue;
    const id = await kennungAus(a.geheim);
    if (!a.antwort) {
      const daten = await briefkasten.hole(id, code);
      if (!daten) continue;
      const datei = await ladeHoch({ name: `ergaenzung-${id}.bin`, parents: [ordner] }, new Blob([daten], { type: "application/octet-stream" }), "");
      await aendere(ordner, (s) => mitAnfrage(s, a.geheim, { antwort: { dateiId: datei.id, zeit: new Date().toISOString() } }));
    }
    await briefkasten.entferne(id, code);
    await aendere(ordner, (s) => {
      const antwort = s.anfragen.find((x) => x.geheim === a.geheim)?.antwort;
      return antwort ? mitAnfrage(s, a.geheim, { antwort: { ...antwort, geleert: true } }) : s;
    });
  }
  for (const p of anfang.postfaecher ?? []) await leere(ordner, p, code);
  return lade(ordner);
}

const offenesPostfach = (stand: Ergaenzungen, zweig?: string) => stand.postfaecher?.find((p) => p.zweig === zweig && !p.geschlossen);

/**
 * Schlitz für die Gäste eines Links. Ohne eingerichteten Briefkasten oder ohne Netz gibt es keinen, und der Link
 * entsteht trotzdem; die App versucht es beim nächsten Aktualisieren wieder.
 */
export async function postfachFuer(ordner: string, zweig?: string, mitbau?: Mitbauer): Promise<Schlitz | undefined> {
  const stand = await lade(ordner);
  const schlitz = ({ kennung, oeffentlich }: Postfach): Schlitz => ({ kennung, schluessel: oeffentlich });
  const da = offenesPostfach(stand, zweig);
  if (da) return schlitz(da);
  if (!stand.code) return undefined;
  const { oeffentlich, privat } = await neuesPaar();
  // Mit einem neuen Passwort gibt es einen neuen Schlitz, aber dieselben Personen.
  const gleich = mitbau && gleicheVon(stand, mitbau.id);
  const neu: Postfach = { ...(zweig && { zweig }), ...(mitbau && { mitbau, gleich }), kennung: neuesGeheimnis(), oeffentlich, privat, erneuert: new Date().toISOString() };
  try {
    await briefkasten.oeffneSchlitz(neu.kennung, stand.code, !!mitbau);
  } catch {
    return undefined;
  }
  // Vielleicht war ein anderes Gerät schneller.
  const danach = await aendere(ordner, (s) => (offenesPostfach(s, zweig) ? s : { ...s, postfaecher: [...(s.postfaecher ?? []), neu] }));
  return schlitz(offenesPostfach(danach, zweig)!);
}

/** Abgemeldet wird beim nächsten Leeren, damit das Abschalten eines Links nie am Briefkasten scheitert. */
export async function schliessePostfach(ordner: string, zweig?: string): Promise<void> {
  if (!offenesPostfach(await lade(ordner), zweig)) return;
  const geschlossen = new Date().toISOString();
  const stand = await aendere(ordner, (s) => ({ ...s, postfaecher: s.postfaecher?.map((p) => (p.zweig === zweig && !p.geschlossen ? { ...p, geschlossen } : p)) }));
  const zu = stand.postfaecher?.filter((p) => p.geschlossen === geschlossen) ?? [];
  // Möglichst gleich; sonst holt es `leere` nach.
  if (stand.code) for (const p of zu) await briefkasten.schliesseSchlitz(p.kennung, stand.code).catch(() => {});
}

async function leere(ordner: string, p: Postfach, code: string): Promise<void> {
  if (p.geschlossen) await briefkasten.schliesseSchlitz(p.kennung, code);
  else if (Date.parse(p.erneuert) + FRIST < Date.now()) {
    await briefkasten.oeffneSchlitz(p.kennung, code, !!p.mitbau);
    const erneuert = new Date().toISOString();
    await aendere(ordner, (s) => ({ ...s, postfaecher: s.postfaecher?.map((x) => (x.kennung === p.kennung ? { ...x, erneuert } : x)) }));
  }
  const zurueck: { brief: string; welcher: string }[] = [];
  for (const brief of await briefkasten.briefe(p.kennung, code)) {
    if (!istGeheimnis(brief)) continue;
    if (!(await lade(ordner)).anfragen.some((a) => a.geheim === brief)) {
      const daten = await briefkasten.holeBrief(p.kennung, brief, code);
      if (!daten) continue;
      let antwort: Antwort | undefined;
      try {
        ({ antwort } = entpackeAntwort(await entsiegle(daten, p.privat, p.kennung)));
      } catch (e) {
        // Dafür ist nur diese App zu alt: liegen lassen. Unlesbares kommt weg.
        if (e instanceof AndereFassung) continue;
      }
      if (antwort?.zurueck && p.mitbau) {
        zurueck.push({ brief, welcher: antwort.zurueck });
        continue;
      }
      if (antwort) {
        const { personId = "", von } = antwort;
        const datei = await ladeHoch({ name: `ergaenzung-${brief}.bin`, parents: [ordner] }, new Blob([daten], { type: "application/octet-stream" }), "");
        const zeit = new Date().toISOString();
        const anfrage: Anfrage = {
          geheim: brief, personIds: [personId], erstellt: zeit, endet: zeit, privat: p.privat,
          antwort: { dateiId: datei.id, zeit, geleert: true }, vorschlag: { ...(von && { von }), postfach: p.kennung, ...(p.mitbau && { mitbau: p.mitbau }) },
        };
        await aendere(ordner, (s) => (s.anfragen.some((a) => a.geheim === brief) ? s : { ...s, anfragen: [...s.anfragen, anfrage] }));
      }
    }
    await briefkasten.entferneBrief(p.kennung, brief, code);
  }
  // Erst wenn alles abgeholt ist. Fehlt der gemeinte Brief noch, bleibt der Zuruf bis zum nächsten Mal liegen.
  for (const { brief, welcher } of zurueck) {
    const vonHier = (a: Anfrage) => a.geheim === welcher && a.vorschlag?.mitbau?.id === p.mitbau!.id;
    if (!(await lade(ordner)).anfragen.some(vonHier)) continue;
    // Schon Übernommenes bleibt; darüber entscheidet nur noch der Eigentümer.
    await aendere(ordner, (s) => ({ ...s, anfragen: s.anfragen.map((a) => (vonHier(a) && !a.erledigt ? { ...a, erledigt: new Date().toISOString(), zurueckgenommen: true as const } : a)) }));
    await briefkasten.entferneBrief(p.kennung, brief, code);
  }
  // Einen Tag Nachlauf für Briefe, die beim Abschalten gerade unterwegs waren.
  // Was von einem Mitbau-Link noch wartet, braucht die Zuordnungen weiter.
  const brauchtNoch = async () => !!p.mitbau && (await lade(ordner)).anfragen.some((a) => wartet(a) && a.vorschlag?.mitbau?.id === p.mitbau!.id);
  if (p.geschlossen && Date.parse(p.geschlossen) + TAG < Date.now() && !(await brauchtNoch())) {
    await aendere(ordner, (s) => ({ ...s, postfaecher: s.postfaecher?.filter((x) => x.kennung !== p.kennung) }));
  }
}

/** Erledigtes nach 30 Tagen in den Papierkorb von Drive, abgelaufene Bitten ohne Antwort aus der Liste. */
async function raeumeAuf(ordner: string): Promise<Ergaenzungen> {
  const stand = await lade(ordner);
  const alt = stand.anfragen.filter((a) => Date.parse(a.erledigt ?? (a.antwort ? "" : a.endet)) + FRIST < Date.now());
  if (!alt.length) return stand;
  for (const a of alt) {
    if (!a.antwort) continue;
    try {
      await inDenPapierkorb(a.antwort.dateiId);
    } catch (e) {
      // Von Hand gelöscht.
      if (!(e instanceof DriveFehler && e.status === 404)) throw e;
    }
  }
  const weg = new Set(alt.map((a) => a.geheim));
  return aendere(ordner, (s) => ({ ...s, anfragen: s.anfragen.filter((a) => !weg.has(a.geheim)) }));
}

export async function oeffne(ordner: string, geheim: string): Promise<OffeneAntwort> {
  const anfrage = (await lade(ordner)).anfragen.find((a) => a.geheim === geheim);
  if (!anfrage?.antwort) throw new Error("Antwort fehlt");
  const daten = await entsiegle(await inhaltRoh(anfrage.antwort.dateiId), anfrage.privat, anfrage.vorschlag?.postfach ?? (await kennungAus(geheim)));
  return { anfrage, ...entpackeAntwort(daten) };
}

/** Alles, was eine vertraute Person geschickt hat und noch wartet. */
export interface Vertrauter extends Mitbauer {
  gleich: Record<string, string>;
  sendungen: Sendung[];
  /** Je Brief die Bilder darin, noch so, wie sie ankamen. */
  fotos: Map<string, Map<string, Blob>>;
}

/** Zuordnungen aus allen Schlitzen dieses Links, auch aus denen vor einem neuen Passwort. */
export const gleicheVon = ({ postfaecher = [] }: Ergaenzungen, id: string): Record<string, string> =>
  Object.assign({}, ...postfaecher.filter((p) => p.mitbau?.id === id).map((p) => p.gleich)) as Record<string, string>;

/** Schon geöffnete Briefe; sie ändern sich nicht mehr. */
const geoeffnet = new Map<string, Promise<OffeneAntwort>>();

export async function ladeVertraute(ordner: string, stand: Ergaenzungen): Promise<Vertrauter[]> {
  const alle = new Map<string, Vertrauter>();
  for (const a of stand.anfragen) {
    const mitbau = a.vorschlag?.mitbau;
    if (!mitbau || !wartet(a)) continue;
    let offen: OffeneAntwort;
    try {
      if (!geoeffnet.has(a.geheim)) geoeffnet.set(a.geheim, oeffne(ordner, a.geheim));
      offen = await geoeffnet.get(a.geheim)!;
    } catch {
      // Beim nächsten Mal wieder versuchen; das Übrige soll nicht daran hängen.
      geoeffnet.delete(a.geheim);
      continue;
    }
    const v: Vertrauter = alle.get(mitbau.id) ?? { ...mitbau, gleich: gleicheVon(stand, mitbau.id), sendungen: [], fotos: new Map() };
    alle.set(mitbau.id, v);
    const { zeit, personId = "", hinweis, quelle, personen } = offen.antwort;
    if (!personen[0]) continue;
    v.sendungen.push({ brief: a.geheim, zeit, personId, angaben: personen[0], ...(hinweis && { hinweis }), ...(quelle && { quelle }), ...(a.entschieden && { entschieden: a.entschieden }) });
    v.fotos.set(a.geheim, offen.fotos);
  }
  return [...alle.values()];
}

export interface Entscheide {
  /** Je Brief und Angabe. */
  entschieden: Record<string, Record<string, Entscheidung>>;
  /** Briefe, in denen nichts mehr offen ist. */
  fertig: string[];
  gleich: Record<string, string>;
  neuigkeiten: Beitragsvermerk[];
}

export const entscheide = (ordner: string, mitbauId: string, { entschieden, fertig, gleich, neuigkeiten }: Entscheide) =>
  aendere(ordner, (stand) => ({
    ...stand,
    anfragen: stand.anfragen.map((a) => {
      if (a.vorschlag?.mitbau?.id !== mitbauId || (!entschieden[a.geheim] && !fertig.includes(a.geheim))) return a;
      return { ...a, entschieden: { ...a.entschieden, ...entschieden[a.geheim] }, ...(fertig.includes(a.geheim) && { erledigt: new Date().toISOString() }) };
    }),
    postfaecher: stand.postfaecher?.map((p) => (p.mitbau?.id === mitbauId ? { ...p, gleich: { ...p.gleich, ...gleich } } : p)),
    ...(neuigkeiten.length > 0 && {
      neuigkeiten: [...(stand.neuigkeiten ?? []).filter((n) => !neuigkeiten.some((x) => x.brief === n.brief)), ...neuigkeiten].slice(-NEUIGKEITEN),
    }),
  }));

/** Erledigtes noch einmal durchsehen, etwa nach einem versehentlichen „Ablehnen“. Was schon im Stammbaum steht, kommt nicht wieder. */
export const legeNochmalVor = (ordner: string, brief: string) =>
  aendere(ordner, (stand) => ({
    ...stand,
    anfragen: stand.anfragen.map((a) => {
      if (a.geheim !== brief || a.zurueckgenommen) return a;
      const rest = { ...a };
      delete rest.erledigt;
      delete rest.entschieden;
      const uebernommen = Object.entries(a.entschieden ?? {}).filter(([, was]) => was === "ja");
      return { ...rest, ...(uebernommen.length > 0 && { entschieden: Object.fromEntries(uebernommen) }) };
    }),
  }));

/** So viele Beiträge zeigt der Link höchstens. */
const NEUIGKEITEN = 30;

export const erledige = (ordner: string, geheim: string, neuigkeit?: Neuigkeit) =>
  aendere(ordner, (stand) => ({
    ...mitAnfrage(stand, geheim, { erledigt: new Date().toISOString() }),
    ...(neuigkeit && { neuigkeiten: [...(stand.neuigkeiten ?? []).filter((n) => n.brief !== geheim), { ...neuigkeit, brief: geheim }].slice(-NEUIGKEITEN) }),
  }));

export const entferneNeuigkeit = (ordner: string, brief: string) =>
  aendere(ordner, (stand) => ({ ...stand, neuigkeiten: stand.neuigkeiten?.filter((n) => n.brief !== brief) }));

/** Was der Link den Gästen über ihre Vorschläge sagt. */
export function rueckmeldung({ anfragen, neuigkeiten = [] }: Ergaenzungen) {
  const erledigt = anfragen.filter((a) => a.vorschlag && a.erledigt).map((a) => a.geheim);
  // Daran ist zu erkennen, ob ein Link veraltet ist.
  const stempel = [erledigt.length, erledigt.at(-1), neuigkeiten.length, neuigkeiten.at(-1)?.brief].join(" ");
  return { erledigt, neuigkeiten, stempel };
}

export async function zieheZurueck(ordner: string, geheim: string): Promise<Ergaenzungen> {
  const { code } = await lade(ordner);
  if (!code) throw new BriefkastenFehler("code");
  await briefkasten.entferne(await kennungAus(geheim), code);
  return aendere(ordner, (stand) => ({ ...stand, anfragen: stand.anfragen.filter((a) => a.geheim !== geheim || a.antwort) }));
}
