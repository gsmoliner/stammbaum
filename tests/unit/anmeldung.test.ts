import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { onRequest } from "../../functions/api/anmeldung/[[weg]]";

const HIER = "https://ahnen.example";
const env = { GOOGLE_GEHEIMNIS: "nur-fuer-tests" };
const BEREICH = "https://www.googleapis.com/auth/drive.file";
let google: ReturnType<typeof vi.fn<(adresse: string, init: { body: URLSearchParams }) => Promise<Response>>>;

beforeEach(() => {
  google = vi.fn(async () => Response.json({ access_token: "a", refresh_token: "dauer-1", scope: BEREICH, expires_in: 3599 }));
  vi.stubGlobal("fetch", google);
});
afterEach(() => vi.unstubAllGlobals());

const frage = (weg: string, { method = "GET", cookie = "", origin = HIER }: { method?: string; cookie?: string; origin?: string } = {}, umgebung: object = env) =>
  // `Cookie` und `Origin` darf ein echter Request im Browser nicht setzen, daher ein Nachbau.
  onRequest({ request: { url: `${HIER}/api/anmeldung${weg}`, method, headers: new Map([["Cookie", cookie], ["Origin", origin]]) } as unknown as Request, env: umgebung });
const cookies = (a: Response) => a.headers.getSetCookie();
const wert = (a: Response, name: string) => cookies(a).find((c) => c.startsWith(`${name}=`))?.split(";")[0] ?? "";
const auftrag = (n = 0) => Object.fromEntries(google.mock.calls[n]![1].body);

async function meldeAn() {
  const start = await frage("/start?konto=eins@example.org");
  const versuch = wert(start, "__Host-versuch");
  const zurueck = await frage(`/zurueck?code=c&state=${versuch.split("=")[1]}`, { cookie: versuch });
  return { start, zurueck, dauer: wert(zurueck, "__Host-dauer") };
}

test("ohne Geheimnis ist die dauerhafte Anmeldung aus", async () => {
  for (const [weg, method] of [["", "GET"], ["/start", "GET"], ["/zugang", "POST"]] as const) expect((await frage(weg, { method }, {})).status).toBe(503);
  expect((await frage("")).status).toBe(204);
});

test("Anmelden: Google fragt nach Dauerzugang, der danach nur verschlüsselt im Cookie steht", async () => {
  const { start, zurueck, dauer } = await meldeAn();
  const ziel = new URL(start.headers.get("Location")!);
  expect(ziel.origin).toBe("https://accounts.google.com");
  expect(Object.fromEntries(ziel.searchParams)).toMatchObject({ access_type: "offline", prompt: "consent", scope: BEREICH, login_hint: "eins@example.org", redirect_uri: `${HIER}/api/anmeldung/zurueck` });
  expect(auftrag()).toMatchObject({ grant_type: "authorization_code", code: "c", client_secret: env.GOOGLE_GEHEIMNIS });
  expect(zurueck.headers.get("Location")).toBe("/?anmeldung=ok");
  const [gesetzt] = cookies(zurueck).filter((c) => c.startsWith("__Host-dauer"));
  for (const teil of ["Secure", "HttpOnly", "SameSite=Strict", "Path=/"]) expect(gesetzt).toContain(teil);
  expect(atob(dauer.split("=")[1]!.replaceAll("-", "+").replaceAll("_", "/"))).not.toContain("dauer-1");
});

test("Rückkehr mit fremder oder fehlender Kennung, ohne Häkchen oder abgebrochen gilt nicht", async () => {
  const start = await frage("/start");
  const versuch = wert(start, "__Host-versuch");
  const state = versuch.split("=")[1];
  const ziel = async (weg: string, cookie = versuch) => {
    const a = await frage(weg, { cookie });
    expect(wert(a, "__Host-dauer")).toBe("");
    return a.headers.get("Location");
  };
  expect(await ziel(`/zurueck?code=c&state=falsch`)).toBe("/?anmeldung=fehler");
  expect(await ziel(`/zurueck?code=c&state=${state}`, "")).toBe("/?anmeldung=fehler");
  expect(await ziel(`/zurueck?error=access_denied&state=${state}`)).toBe("/?anmeldung=abgebrochen");
  expect(google).not.toHaveBeenCalled();
  google.mockResolvedValueOnce(Response.json({ access_token: "a", refresh_token: "d", scope: "email" }));
  expect(await ziel(`/zurueck?code=c&state=${state}`)).toBe("/?anmeldung=ohne-drive");
  google.mockResolvedValueOnce(Response.json({ access_token: "a", scope: BEREICH }));
  expect(await ziel(`/zurueck?code=c&state=${state}`)).toBe("/?anmeldung=fehler");
});

test("Erneuern: frischer Zugang, bei Widerruf abgemeldet, bei Störung bleibt die Anmeldung", async () => {
  const { dauer } = await meldeAn();
  const erneuere = (cookie = dauer, origin = HIER, umgebung: object = env) => frage("/zugang", { method: "POST", cookie, origin }, umgebung);
  google.mockResolvedValueOnce(Response.json({ access_token: "neu", expires_in: 3599 }));
  const gut = await erneuere();
  expect(await gut.json()).toEqual({ access_token: "neu", expires_in: 3599 });
  expect(auftrag(1)).toMatchObject({ grant_type: "refresh_token", refresh_token: "dauer-1" });
  expect(wert(gut, "__Host-dauer")).not.toBe("__Host-dauer=");

  google.mockResolvedValueOnce(Response.json({ error: "backend_error" }, { status: 500 }));
  const gestoert = await erneuere();
  expect([gestoert.status, cookies(gestoert)]).toEqual([502, []]);
  google.mockRejectedValueOnce(new TypeError("Netz"));
  expect((await erneuere()).status).toBe(502);

  google.mockResolvedValueOnce(Response.json({ error: "invalid_grant" }, { status: 400 }));
  const widerrufen = await erneuere();
  expect([widerrufen.status, wert(widerrufen, "__Host-dauer")]).toEqual([401, "__Host-dauer="]);

  const rufe = google.mock.calls.length;
  expect((await erneuere("")).status).toBe(401);
  expect((await erneuere(`${dauer.slice(0, -4)}AAAA`)).status).toBe(401);
  expect((await erneuere(dauer, HIER, { GOOGLE_GEHEIMNIS: "anderes" })).status).toBe(401);
  expect((await erneuere(dauer, "https://fremd.example")).status).toBe(403);
  expect((await frage("/zugang", { cookie: dauer })).status).toBe(404);
  expect(google.mock.calls.length).toBe(rufe);
});
