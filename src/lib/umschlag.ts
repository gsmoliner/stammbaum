import { verbinde } from "@/lib/tresor";

/**
 * Verschlüsselung für den Briefkasten. Der Link trägt ein Geheimnis, aus dem Kennung und Schlüssel der Bitte folgen;
 * der Betreiber des Briefkastens sieht nur die Kennung. Antworten gehen an einen öffentlichen Schlüssel, der in der
 * Bitte steht: Öffnen kann sie nur, wer den privaten hat, also nicht einmal, wer den Link kennt.
 */
type Bytes = Uint8Array<ArrayBuffer>;

const START = 12;
/** Länge eines öffentlichen Schlüssels der Kurve P-256. */
const PUNKT = 65;
const KURVE = { name: "ECDH", namedCurve: "P-256" };
const text = (t: string) => new TextEncoder().encode(t);

export class UmschlagDefekt extends Error {
  override name = "UmschlagDefekt";
}

export function zuText(bytes: Uint8Array): string {
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function ausText(t: string): Bytes {
  return Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (z) => z.charCodeAt(0));
}

/** 22 Zeichen, nicht zu erraten. */
export const neuesGeheimnis = () => zuText(crypto.getRandomValues(new Uint8Array(16)));
export const istGeheimnis = (t: string) => /^[\w-]{22}$/.test(t);

async function leiteAb(roh: BufferSource, zweck: string, bits: number): Promise<Bytes> {
  const schluessel = await crypto.subtle.importKey("raw", roh, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: text(zweck) }, schluessel, bits));
}

/** Kennung im Briefkasten; aus ihr lässt sich das Geheimnis nicht zurückrechnen. */
export const kennungAus = async (geheim: string) => zuText(await leiteAb(ausText(geheim), "stammbaum kennung", 128));

async function verschluessle(roh: Bytes, inhalt: Bytes, bezug: string): Promise<Bytes> {
  const start = crypto.getRandomValues(new Uint8Array(START));
  const schluessel = await crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["encrypt"]);
  return verbinde([start, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: start, additionalData: text(bezug) }, schluessel, inhalt))]);
}

async function entschluessle(roh: Bytes, daten: Bytes, bezug: string): Promise<Bytes> {
  const schluessel = await crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["decrypt"]);
  const angaben = { name: "AES-GCM", iv: daten.slice(0, START), additionalData: text(bezug) };
  return new Uint8Array(await crypto.subtle.decrypt(angaben, schluessel, daten.slice(START)));
}

export const verschliesseBitte = async (inhalt: Bytes, geheim: string) =>
  verschluessle(await leiteAb(ausText(geheim), "stammbaum bitte", 256), inhalt, "bitte");

export async function oeffneBitte(daten: Bytes, geheim: string): Promise<Bytes> {
  try {
    return await entschluessle(await leiteAb(ausText(geheim), "stammbaum bitte", 256), daten, "bitte");
  } catch {
    throw new UmschlagDefekt("Die Bitte lässt sich nicht öffnen");
  }
}

export interface Schluesselpaar {
  oeffentlich: string;
  privat: JsonWebKey;
}

export async function neuesPaar(): Promise<Schluesselpaar> {
  const paar = await crypto.subtle.generateKey(KURVE, true, ["deriveBits"]);
  return {
    oeffentlich: zuText(new Uint8Array(await crypto.subtle.exportKey("raw", paar.publicKey))),
    privat: await crypto.subtle.exportKey("jwk", paar.privateKey),
  };
}

async function gemeinsam(privat: CryptoKey, oeffentlich: Bytes, einmal: Bytes): Promise<Bytes> {
  const punkt = await crypto.subtle.importKey("raw", oeffentlich, KURVE, false, []);
  const roh = await crypto.subtle.deriveBits({ name: "ECDH", public: punkt }, privat, 256);
  return leiteAb(roh, `stammbaum antwort ${zuText(einmal)}`, 256);
}

/** Aufbau: einmaliger öffentlicher Schlüssel (65 Bytes), Startwert (12), Inhalt. `bezug` bindet an die eine Bitte. */
export async function versiegle(inhalt: Bytes, oeffentlich: string, bezug: string): Promise<Bytes> {
  const paar = await crypto.subtle.generateKey(KURVE, false, ["deriveBits"]);
  const einmal = new Uint8Array(await crypto.subtle.exportKey("raw", paar.publicKey));
  return verbinde([einmal, await verschluessle(await gemeinsam(paar.privateKey, ausText(oeffentlich), einmal), inhalt, bezug)]);
}

export async function entsiegle(daten: Bytes, privat: JsonWebKey, bezug: string): Promise<Bytes> {
  try {
    const schluessel = await crypto.subtle.importKey("jwk", privat, KURVE, false, ["deriveBits"]);
    const einmal = daten.slice(0, PUNKT);
    return await entschluessle(await gemeinsam(schluessel, einmal, einmal), daten.slice(PUNKT), bezug);
  } catch {
    throw new UmschlagDefekt("Die Antwort lässt sich nicht öffnen");
  }
}
