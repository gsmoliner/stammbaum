/** Zugang zum Briefkasten (functions/api/briefkasten). Es gibt ihn nur an der Adresse bei Cloudflare. */
const ADRESSE = "/api/briefkasten";

export type Grund =
  /** An dieser Adresse gibt es keinen, oder er ist noch nicht eingerichtet. */
  | "fehlt"
  | "code"
  /** Zurückgezogen, abgelaufen oder schon abgeholt. */
  | "ungueltig"
  | "gross"
  | "zuoft"
  | "netz";

export class BriefkastenFehler extends Error {
  override name = "BriefkastenFehler";
  /** `offen`: was bei „fehlt“ in der Einrichtung noch offen ist, wie im Kopf `X-Briefkasten-Fehlt`. */
  constructor(readonly grund: Grund, readonly offen: string[] = []) {
    super(`Briefkasten: ${grund}`);
  }
}

const GRUENDE: Record<number, Grund> = { 401: "code", 404: "ungueltig", 413: "gross", 429: "zuoft", 503: "fehlt" };

async function rufe(weg: string, init: RequestInit & { code?: string } = {}): Promise<Response> {
  const { code, ...rest } = init;
  let antwort: Response;
  try {
    antwort = await fetch(`${ADRESSE}${weg}`, {
      ...rest,
      headers: code ? { "X-Code": code } : {},
      // Fotos brauchen am Handy leicht eine Minute.
      signal: AbortSignal.timeout(180_000),
    });
  } catch {
    throw new BriefkastenFehler("netz");
  }
  if (antwort.headers.get("X-Briefkasten") !== "1") throw new BriefkastenFehler("fehlt");
  if (!antwort.ok) {
    const offen = antwort.headers.get("X-Briefkasten-Fehlt")?.split(",");
    throw new BriefkastenFehler(GRUENDE[antwort.status] ?? "netz", offen);
  }
  return antwort;
}

const bytes = async (antwort: Response) => new Uint8Array(await antwort.arrayBuffer());

export const briefkasten = {
  pruefeCode: async (code: string) => void (await rufe("", { code })),
  legeBitte: async (id: string, inhalt: Uint8Array<ArrayBuffer>, code: string) =>
    void (await rufe(`/bitte/${id}`, { method: "PUT", body: inhalt, code })),
  liesBitte: async (id: string) => bytes(await rufe(`/bitte/${id}`)),
  /** Entfernt auch eine wartende Antwort. */
  entferne: async (id: string, code: string) => void (await rufe(`/bitte/${id}`, { method: "DELETE", code })),
  wirfEin: async (id: string, inhalt: Uint8Array<ArrayBuffer>) =>
    void (await rufe(`/antwort/${id}`, { method: "PUT", body: inhalt })),
  /** `undefined`, solange niemand geantwortet hat. */
  async hole(id: string, code: string): Promise<Uint8Array<ArrayBuffer> | undefined> {
    try {
      return await bytes(await rufe(`/antwort/${id}`, { code }));
    } catch (e) {
      if (e instanceof BriefkastenFehler && e.grund === "ungueltig") return undefined;
      throw e;
    }
  },
  /** Schlitz eines Familien-Links: anlegen oder verlängern. `vertraut`: für einen Mitbau-Link, nimmt mehr und Größeres an. */
  oeffneSchlitz: async (id: string, code: string, vertraut = false) => void (await rufe(`/familie/${id}${vertraut ? "?vertraut=1" : ""}`, { method: "PUT", code })),
  /** Danach nimmt der Schlitz nichts mehr an; Briefe darin bleiben. */
  schliesseSchlitz: async (id: string, code: string) => void (await rufe(`/familie/${id}`, { method: "DELETE", code })),
  /** Kennungen der wartenden Briefe. */
  briefe: async (id: string, code: string) => (await (await rufe(`/familie/${id}`, { code })).json()) as string[],
  /** `undefined`, wenn er schon weg ist: Die Liste hinkt bei Cloudflare bis zu einer Minute nach. */
  async holeBrief(id: string, brief: string, code: string): Promise<Uint8Array<ArrayBuffer> | undefined> {
    try {
      return await bytes(await rufe(`/familie/${id}/${brief}`, { code }));
    } catch (e) {
      if (e instanceof BriefkastenFehler && e.grund === "ungueltig") return undefined;
      throw e;
    }
  },
  entferneBrief: async (id: string, brief: string, code: string) => void (await rufe(`/familie/${id}/${brief}`, { method: "DELETE", code })),
  schickeBrief: async (id: string, brief: string, inhalt: Uint8Array<ArrayBuffer>) =>
    void (await rufe(`/familie/${id}/${brief}`, { method: "PUT", body: inhalt })),
};
