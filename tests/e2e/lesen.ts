import type { BrowserContext } from "@playwright/test";
import { onRequest } from "../../functions/api/lesen/[[weg]]";
import type { Leseauftrag, Lesung } from "../../src/model/lesung";
import { CODE, FalscherSpeicher, LESE_CODE } from "../kasten";

/** Der echte Dienst für Leseaufträge, mit Speicher im Arbeitsspeicher; `antworte` spielt den Vorleser. */
export class Lesedienst {
  constructor(private readonly speicher: FalscherSpeicher) {}

  private rufe = (url: string, methode: string, kopf: Record<string, string>, inhalt?: Uint8Array) =>
    onRequest({
      request: new Request(url, { method: methode, headers: { ...kopf, ...(inhalt && { "Content-Length": String(inhalt.length) }) }, ...(inhalt && { body: new Uint8Array(inhalt) }) }),
      env: { BRIEFKASTEN: this.speicher, BRIEFKASTEN_CODE: CODE, LESE_CODE },
    });

  async richteEin(context: BrowserContext) {
    await context.route(/\/api\/lesen(\/|$)/, async (route) => {
      const anfrage = route.request();
      const antwort = await this.rufe(anfrage.url(), anfrage.method(), { "X-Code": anfrage.headers()["x-code"] ?? "" }, anfrage.postDataBuffer() ?? undefined);
      await route.fulfill({ status: antwort.status, headers: Object.fromEntries(antwort.headers), body: Buffer.from(await antwort.arrayBuffer()) });
    });
  }

  private alsVorleser = (weg: string, methode = "GET", inhalt?: string) =>
    this.rufe(`https://x.example/api/lesen${weg}`, methode, { Authorization: `Bearer ${LESE_CODE}` }, inhalt ? new TextEncoder().encode(inhalt) : undefined);

  async offene(): Promise<Leseauftrag[]> {
    const antwort = await this.alsVorleser("/offen");
    return antwort.status === 204 ? [] : ((await antwort.json()) as Leseauftrag[]);
  }

  async bildgroesse(id: string) {
    return (await (await this.alsVorleser(`/bild/${id}`)).arrayBuffer()).byteLength;
  }

  async antworte(id: string, lesung: Lesung) {
    const { status } = await this.alsVorleser(`/antwort/${id}`, "PUT", JSON.stringify(lesung));
    if (status !== 204) throw new Error(`Antwort abgelehnt: ${status}`);
  }
}
