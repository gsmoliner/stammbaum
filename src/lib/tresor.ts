/**
 * Verschlüsselung mit Passwort (PBKDF2 und AES-GCM, beides im Browser eingebaut). Die Datei ist für jeden abrufbar, der
 * den Link kennt; ohne Passwort ist sie wertlos.
 *
 * Aufbau: Kennung (4 Bytes), Salz (16), Startwert (12), verschlüsselter Inhalt.
 */
const KENNUNG = new TextEncoder().encode("FAM1");
const SALZ = 16;
const START = 12;
/** Empfehlung von OWASP für PBKDF2 mit SHA-256; macht Durchprobieren langsam. */
const RUNDEN = 600_000;

export class FalschesPasswort extends Error {
  override name = "FalschesPasswort";
}
export class FremdeDatei extends Error {
  override name = "FremdeDatei";
}

/** Leerzeichen, Bindestriche und Großschreibung sind beim Abtippen vom Zettel egal. */
const vereinheitlicht = (passwort: string) => passwort.normalize("NFC").toLowerCase().replace(/[\s\-–]+/g, "");

async function schluesselAus(passwort: string, salz: BufferSource): Promise<CryptoKey> {
  const roh = await crypto.subtle.importKey("raw", new TextEncoder().encode(vereinheitlicht(passwort)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salz, iterations: RUNDEN },
    roh,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function verschliesse(inhalt: BufferSource, passwort: string): Promise<Uint8Array<ArrayBuffer>> {
  const salz = crypto.getRandomValues(new Uint8Array(SALZ));
  const start = crypto.getRandomValues(new Uint8Array(START));
  const geheim = await crypto.subtle.encrypt({ name: "AES-GCM", iv: start }, await schluesselAus(passwort, salz), inhalt);
  return verbinde([KENNUNG, salz, start, new Uint8Array(geheim)]);
}

export async function oeffneTresor(datei: Uint8Array<ArrayBuffer>, passwort: string): Promise<Uint8Array<ArrayBuffer>> {
  const vorn = KENNUNG.length + SALZ + START;
  if (datei.length <= vorn || KENNUNG.some((b, i) => datei[i] !== b)) throw new FremdeDatei("Unbekanntes Format");
  const salz = datei.slice(KENNUNG.length, KENNUNG.length + SALZ);
  const start = datei.slice(KENNUNG.length + SALZ, vorn);
  const schluessel = await schluesselAus(passwort, salz);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: start }, schluessel, datei.slice(vorn)));
  } catch {
    // AES-GCM merkt selbst, ob der Schlüssel passt.
    throw new FalschesPasswort("Das Passwort passt nicht");
  }
}

export function verbinde(teile: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const alles = new Uint8Array(teile.reduce((n, t) => n + t.length, 0));
  let stelle = 0;
  for (const t of teile) {
    alles.set(t, stelle);
    stelle += t.length;
  }
  return alles;
}
