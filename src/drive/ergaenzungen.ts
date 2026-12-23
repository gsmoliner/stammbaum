import { DriveFehler } from "@/drive/anmeldung";
import { inDenPapierkorb, inhalt, inhaltRoh, JSON_ART, ladeHoch, suche } from "@/drive/dateien";
import { briefkasten, BriefkastenFehler } from "@/lib/briefkasten";
import { entpackeAntwort } from "@/lib/ergaenzungspaket";
import { entsiegle, kennungAus, neuesGeheimnis, neuesPaar, verschliesseBitte } from "@/lib/umschlag";
import type { Antwort, Formular, Formularperson } from "@/model/ergaenzung";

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
}

export interface Ergaenzungen {
  schemaVersion: 1;
  /** Zugang zum Briefkasten, derselbe wie in den Einstellungen bei Cloudflare. */
  code?: string;
  anfragen: Anfrage[];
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
  return lade(ordner);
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
  const daten = await entsiegle(await inhaltRoh(anfrage.antwort.dateiId), anfrage.privat, await kennungAus(geheim));
  return { anfrage, ...entpackeAntwort(daten) };
}

export const erledige = (ordner: string, geheim: string) =>
  aendere(ordner, (stand) => mitAnfrage(stand, geheim, { erledigt: new Date().toISOString() }));

export async function zieheZurueck(ordner: string, geheim: string): Promise<Ergaenzungen> {
  const { code } = await lade(ordner);
  if (!code) throw new BriefkastenFehler("code");
  await briefkasten.entferne(await kennungAus(geheim), code);
  return aendere(ordner, (stand) => ({ ...stand, anfragen: stand.anfragen.filter((a) => a.geheim !== geheim || a.antwort) }));
}
