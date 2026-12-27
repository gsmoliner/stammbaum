import type { Speicher } from "../functions/api/briefkasten/[[weg]]";

/** Cloudflare KV im Arbeitsspeicher. */
export class FalscherSpeicher implements Speicher {
  daten = new Map<string, { wert: ArrayBuffer; ttl: number; metadata?: unknown }>();

  async get(schluessel: string) {
    return this.daten.get(schluessel)?.wert ?? null;
  }
  async getWithMetadata(schluessel: string) {
    const da = this.daten.get(schluessel);
    return { value: da ? new Response(da.wert).body : null, metadata: da?.metadata ?? null };
  }
  async put(schluessel: string, wert: ArrayBuffer, { expirationTtl, metadata }: { expirationTtl: number; metadata?: unknown }) {
    this.daten.set(schluessel, { wert, ttl: expirationTtl, metadata });
  }
  async delete(schluessel: string) {
    this.daten.delete(schluessel);
  }
  async list({ prefix }: { prefix: string }) {
    return { keys: [...this.daten.keys()].filter((name) => name.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
  }
}

export const CODE = "nur-zum-testen-0123456789";

/** Zugang des Vorlesers (functions/api/lesen). */
export const LESE_CODE = "vorleser-zum-testen-0123456789";
