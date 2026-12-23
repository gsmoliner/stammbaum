import type { BrowserContext } from "@playwright/test";
import { onRequest } from "../../functions/api/briefkasten/[[weg]]";
import { CODE, FalscherSpeicher } from "../kasten";

export { CODE };

/** Der echte Briefkasten, nur mit Speicher im Arbeitsspeicher statt bei Cloudflare. */
export class Briefkasten {
  speicher = new FalscherSpeicher();

  async richteEin(context: BrowserContext) {
    await context.route("**/api/briefkasten**", (r) => this.leite(r));
    await context.route("**/api/briefkasten/**", (r) => this.leite(r));
  }

  private async leite(route: Parameters<Parameters<BrowserContext["route"]>[1]>[0]) {
    const anfrage = route.request();
    const inhalt = anfrage.postDataBuffer();
    const request = new Request(anfrage.url(), {
      method: anfrage.method(),
      headers: { "X-Code": anfrage.headers()["x-code"] ?? "", ...(inhalt && { "Content-Length": String(inhalt.length) }) },
      ...(inhalt && { body: new Uint8Array(inhalt) }),
    });
    const antwort = await onRequest({ request, env: { BRIEFKASTEN: this.speicher, BRIEFKASTEN_CODE: CODE } });
    await route.fulfill({ status: antwort.status, headers: Object.fromEntries(antwort.headers), body: Buffer.from(await antwort.arrayBuffer()) });
  }
}
