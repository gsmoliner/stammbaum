import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { onRequest } from "../../functions/api/anmeldung/[[weg]]";
import { FalschesGoogle } from "./google";

const HIER = "http://localhost:4173";

/** Die echte Funktion von Cloudflare, dahinter ein nachgebautes Google. */
class Dauer {
  /** So antwortet Google auf der Anmeldeseite. */
  antwort: "ja" | "nein" = "ja";
  widerrufen = false;
  anmeldungen = 0;
  erneuert = 0;

  async richteEin(context: BrowserContext) {
    const echt = globalThis.fetch;
    globalThis.fetch = (async (adresse: string, init: { body: URLSearchParams }) => {
      if (adresse !== "https://oauth2.googleapis.com/token") return echt(adresse, init);
      if (this.widerrufen) return Response.json({ error: "invalid_grant" }, { status: 400 });
      if (init.body.get("grant_type") === "refresh_token") this.erneuert++;
      return Response.json({ access_token: `t${Date.now()}`, refresh_token: "dauer", expires_in: 3600, scope: "https://www.googleapis.com/auth/drive.file" });
    }) as typeof fetch;
    // Statt einer Umleitung eine Seite, die weiterführt: Umleitungen kann Playwright nicht nachbauen.
    const fuehre = (ziel: string) => `<script>location.replace(${JSON.stringify(ziel)})</script>`;
    await context.route("https://accounts.google.com/o/oauth2/**", (r) => {
      this.anmeldungen++;
      const url = new URL(r.request().url());
      const ausgang = this.antwort === "ja" ? "code=c" : "error=access_denied";
      return r.fulfill({ contentType: "text/html", body: fuehre(`${url.searchParams.get("redirect_uri")}?${ausgang}&state=${url.searchParams.get("state")}`) });
    });
    await context.route(/\/api\/anmeldung/, async (r) => {
      const anfrage = r.request();
      const cookie = (await context.cookies(HIER)).map((c) => `${c.name}=${c.value}`).join("; ");
      const headers = new Map([["Cookie", cookie], ["Origin", HIER]]);
      const a = await onRequest({ request: { url: anfrage.url(), method: anfrage.method(), headers } as unknown as Request, env: { GOOGLE_GEHEIMNIS: "nur-fuer-tests" } });
      for (const c of a.headers.getSetCookie()) {
        const [name, value] = c.split(";")[0]!.split("=") as [string, string];
        if (value) await context.addCookies([{ name, value, url: "https://localhost:4173/", secure: true, httpOnly: true }]);
        else await context.clearCookies({ name });
      }
      const ziel = a.headers.get("Location");
      if (ziel) return r.fulfill({ contentType: "text/html", body: fuehre(ziel.replace(/^\/\?/, "/stammbaum/?")) });
      return r.fulfill({ status: a.status, headers: { "X-Anmeldung": "1" }, body: await a.text() });
    });
  }
}

const richteEin = async (context: BrowserContext) => {
  const google = new FalschesGoogle();
  const dauer = new Dauer();
  await google.richteEin(context);
  await dauer.richteEin(context);
  return { google, dauer };
};
const status = (page: Page, text: string) => expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
const ampel = (page: Page, text: string) =>
  expect(page.getByRole("status").filter({ hasText: text }).or(page.getByRole("link", { name: new RegExp(`^${text}`) })).filter({ visible: true }).first()).toBeVisible();

async function beginne(page: Page) {
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await status(page, "Du bist als opa@example.org angemeldet");
  expect(page.url()).not.toContain("anmeldung=");
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await ampel(page, "In Google Drive gesichert");
}
/** Als wären Stunden vergangen: Der Zugang ist abgelaufen, der Dauerzugang nicht. */
const laufeAb = (page: Page) => page.evaluate(() => { sessionStorage.removeItem("google-zugang"); localStorage.removeItem("google-zugang"); });

test("dauerhaft: einmal anmelden, danach nach Stunden und nach dem Schließen weiter verbunden", async ({ page, context }) => {
  const { dauer } = await richteEin(context);
  await beginne(page);
  expect(dauer.anmeldungen).toBe(1);

  // Offene Seite nach dem Aufwachen des Geräts.
  await laufeAb(page);
  const bisher = dauer.erneuert;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect.poll(() => dauer.erneuert).toBe(bisher + 1);
  await ampel(page, "In Google Drive gesichert");

  await laufeAb(page);
  await page.close();
  const neu = await context.newPage();
  await neu.goto("./");
  await ampel(neu, "In Google Drive gesichert");
  expect(dauer.anmeldungen).toBe(1);

  // Trennen meldet auch dauerhaft ab.
  await neu.goto("./#/einstellungen");
  await neu.getByRole("button", { name: "Verbindung trennen" }).click();
  await expect.poll(async () => (await context.cookies("https://localhost:4173/")).filter((c) => c.name === "__Host-dauer").length).toBe(0);
});

test("dauerhaft: widerrufen heißt wieder verbinden, und zwar dort, wo man war", async ({ page, context }) => {
  const { dauer } = await richteEin(context);
  await beginne(page);
  dauer.widerrufen = true;
  await laufeAb(page);
  await page.reload();
  await ampel(page, "Alles gesichert");
  await page.goto("./#/mehr");

  // Abgebrochen: eine Meldung, kein Kreislauf.
  dauer.widerrufen = false;
  dauer.antwort = "nein";
  await page.getByRole("button", { name: "Wieder verbinden" }).filter({ visible: true }).first().click();
  await status(page, "Die Anmeldung wurde abgebrochen.");
  expect(dauer.anmeldungen).toBe(2);

  dauer.antwort = "ja";
  await page.getByRole("button", { name: "Wieder verbinden" }).filter({ visible: true }).first().click();
  await ampel(page, "In Google Drive gesichert");
  expect(page.url()).toMatch(/#\/mehr$/);
  expect(dauer.anmeldungen).toBe(3);
});

test("dauerhaft: sperrt der Browser Cookies, bleibt es bei einer Meldung", async ({ page, context }) => {
  const { dauer } = await richteEin(context);
  await context.route(/\/api\/anmeldung\/zugang/, (r) => r.fulfill({ status: 401 }));
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await status(page, "Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.");
  expect(dauer.anmeldungen).toBe(1);
});
