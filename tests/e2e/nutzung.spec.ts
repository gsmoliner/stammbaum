import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { onRequest } from "../../functions/api/nutzung/[[weg]]";
import { GOOGLE } from "../../src/config";
import { Briefkasten, CODE } from "./briefkasten";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

/** Der echte Dienst; nur die Rückfrage bei Google ist nachgebaut. */
async function richteNutzungEin(context: BrowserContext, kasten: Briefkasten) {
  const echt = globalThis.fetch;
  globalThis.fetch = (ziel, init) => (String(ziel).includes("tokeninfo") ? Promise.resolve(Response.json({ aud: GOOGLE.clientId })) : echt(ziel, init));
  await context.route(/\/api\/nutzung/, async (route) => {
    const anfrage = route.request();
    const inhalt = anfrage.postDataBuffer();
    const kopf = anfrage.headers();
    const antwort = await onRequest({
      request: new Request(anfrage.url(), {
        method: anfrage.method(),
        headers: { "X-Code": kopf["x-code"] ?? "", Authorization: kopf.authorization ?? "", ...(inhalt && { "Content-Length": String(inhalt.length) }) },
        ...(inhalt && { body: new Uint8Array(inhalt) }),
      }),
      env: { BRIEFKASTEN: kasten.speicher, BRIEFKASTEN_CODE: CODE },
    });
    await route.fulfill({ status: antwort.status, headers: Object.fromEntries(antwort.headers), body: Buffer.from(await antwort.arrayBuffer()) });
  });
}

async function beginne(page: Page, google: FalschesGoogle) {
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde(/^stammbaum-.*\.ged$/).length).toBe(1);
}

/** Wie in src/model/nutzung.ts, dessen Kürzel „@/“ hier nicht gilt. */
interface Ereignis {
  a: string;
  w: string;
  o?: string;
  x?: number;
  d?: number;
  n?: number;
  s?: string;
  l?: string[];
  u?: string[];
}

const mitschrift = (page: Page) => page.evaluate(() => (localStorage.getItem("nutzung-tage") ?? "") + (localStorage.getItem("nutzung-neu") ?? ""));
const ereignisse = (page: Page): Promise<Ereignis[]> =>
  page.evaluate(() => {
    const lies = (schluessel: string) => JSON.parse(localStorage.getItem(schluessel) ?? "{}") as object;
    const tage = Object.values(lies("nutzung-tage")) as { ereignisse: Ereignis[] }[];
    return [...tage.flatMap((t) => t.ereignisse), ...((lies("nutzung-neu") as { ereignisse?: Ereignis[] }).ereignisse ?? [])];
  });

test("Bedienung aufzeichnen: Hinweis, nichts aus dem Stammbaum, Vorschlag, Auswertung, Ausschalten", async ({ page, context, isMobile }) => {
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await richteNutzungEin(context, kasten);
  await beginne(page, google);

  const hinweis = page.getByRole("region", { name: "Hinweis zur Nutzung" });
  await expect(hinweis).toContainText("Klicks, Mausbewegungen und Pausen");
  await pruefeLesbarkeit(page);
  await page.goto("./#/anzeige");
  await expect(hinweis).toBeVisible();
  await hinweis.getByRole("button", { name: "Verstanden" }).click();
  await expect(hinweis).toHaveCount(0);

  await page.goto("./#/");
  const feld = await suchfeld(page);
  await feld.fill("Xyzzy");
  await expect.poll(() => mitschrift(page)).toContain("Suche ohne Treffer");
  await feld.fill("Peter Muster");
  await page.getByRole("option", { name: /Peter Muster/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /Peter Muster/ })).toBeVisible();
  await page.getByRole("heading", { level: 1 }).click();
  // Derselbe Punkt, aber kein Doppelklick, der Text markieren würde.
  await page.waitForTimeout(700);
  await page.getByRole("heading", { level: 1 }).click();
  await page.goto("./#/baum");
  // Am Handy zeigt der Stammbaum eine Familie statt Kästchen.
  if (!isMobile) await page.locator("[data-person]").first().click();
  const stand = await mitschrift(page);
  for (const teil of ["Personenseite", "Suchtreffer", "Überschrift", "Person suchen", ...(isMobile ? [] : ["Person im Stammbaum"])]) expect(stand).toContain(teil);
  expect(stand).not.toMatch(/Peter|Muster|Xyzzy|#|\/person/);

  // Der Vorschlag nennt die Seite davor, auch wenn man am Handy über „Mehr“ geht.
  if (isMobile) await page.getByRole("link", { name: "Mehr", exact: true }).click();
  const knopf = page.getByRole("button", { name: "Verbesserung vorschlagen" }).filter({ visible: true });
  // Am Handy steht er unter „Mehr“ ganz unten, am PC immer im Bild.
  if (!isMobile) await expect(knopf).toBeInViewport({ ratio: 1 });
  await knopf.click();
  await expect(page.getByRole("dialog")).toContainText("„Stammbaum“");
  await page.getByLabel("Was könnte einfacher oder besser sein?").fill("Schrift im Baum größer");
  await page.getByRole("button", { name: "Abschicken" }).click();
  await expect(page.getByRole("dialog")).toContainText("Dein Vorschlag ist angekommen");
  await page.getByRole("dialog").getByRole("button", { name: "Schließen" }).first().click();
  const dort = () => [...kasten.speicher.daten].map(([k, v]) => k + Buffer.from(v.wert).toString("latin1")).join();
  expect(dort()).not.toContain("Schrift im Baum");

  // Beim Öffnen geht alles Offene hinaus.
  await page.reload();
  await expect.poll(() => [...kasten.speicher.daten.keys()].some((k) => k.startsWith("nutzung:"))).toBe(true);

  await page.goto("./#/einstellungen");
  // Nach dem Neuladen steht dort zuerst „Wird geladen …“.
  await expect(page.getByRole("heading", { level: 1, name: "Einstellungen" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("link", { name: "Auswertung ansehen" }).click();
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByText("Schrift im Baum größer")).toBeVisible();
  await expect(page.getByText("Suche ohne Treffer (Startseite)")).toBeVisible();
  await expect(page.getByText(/^Version \d+\.\d+\.\d+ · aktuell · zuletzt offen heute, \d\d:\d\d$/)).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.locator("summary").first().click();
  await expect(page.getByText(/tippt vergeblich auf: Überschrift/)).toBeVisible();
  await page.getByRole("button", { name: "Erledigt, löschen" }).click();
  await expect(page.getByText("Noch keine.")).toBeVisible();

  const loeschen = page.getByRole("button", { name: "Alles löschen" });
  const aufzeichnungen = () => [...kasten.speicher.daten.keys()].filter((k) => k.startsWith("nutzung:")).length;
  await loeschen.click();
  await expect(page.getByRole("alertdialog")).toContainText("Ergänzungen von Verwandten");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Abbrechen" }).click();
  expect(aufzeichnungen()).toBeGreaterThan(0);
  await loeschen.click();
  await page.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(page.getByText("Alles gelöscht.")).toBeVisible();
  await expect(page.getByText("Noch keine Aufzeichnung da.")).toBeVisible();
  await expect(loeschen).toHaveCount(0);
  expect(aufzeichnungen()).toBe(0);

  await page.goto("./#/einstellungen");
  await page.getByRole("switch", { name: "Bedienung wird aufgezeichnet" }).click();
  // Übrig bleibt nur, wann zuletzt alles gelöscht wurde.
  await expect.poll(() => [...kasten.speicher.daten.keys()]).toEqual(["nutzung-geleert"]);
  await page.goto("./#/personen");
  await expect(page.getByRole("heading", { level: 1, name: "Alle Personen" })).toBeVisible();
  expect(await mitschrift(page)).toBe("");
});

test("Auswertung je Stammbaum: auswählen, benennen, einzeln löschen", async ({ page, context }) => {
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await richteNutzungEin(context, kasten);
  await beginne(page, google);
  await page.getByRole("button", { name: "Verstanden" }).click();
  // Beim Öffnen geht alles Offene hinaus, auch was vor dem Anlegen des Stammbaums aufgezeichnet wurde.
  await page.reload();
  const namen = () => [...kasten.speicher.daten.keys()].filter((k) => k.startsWith("nutzung:"));
  await expect.poll(namen).toEqual([expect.stringMatching(/^nutzung:[\w-]{22}:\d{4}-\d\d-\d\d:[\w-]{22}$/)]);

  // Ein zweiter Stammbaum auf anderen Geräten, dazu etwas aus der Zeit vor der Trennung.
  const gestern = new Date(Date.now() - 24 * 60 * 60_000);
  const geraet = { art: "Handy", breite: 390, hoehe: 844, groesse: "groß", farben: "hell", app: true, version: "0.80.0" };
  const zweiter = "Z".repeat(22);
  const lege = (weg: string, inhalt: object) =>
    page.evaluate(([w, i]) => fetch(`/api/nutzung${w}`, { method: "PUT", headers: { Authorization: "Bearer x" }, body: i }).then((a) => a.status), [weg, JSON.stringify(inhalt)] as const);
  const tag = (w: string) => ({ v: 1, geraet, ereignisse: [{ z: gestern.getTime(), a: "seite", w: "Startseite" }, { z: gestern.getTime() + 60_000, a: "leer", w }] });
  const datum = gestern.toLocaleDateString("sv-SE");
  expect(await lege(`/tag/${"h".repeat(22)}/${datum}/${zweiter}`, tag("Bild"))).toBe(204);
  expect(await lege(`/tag/${"f".repeat(22)}/${datum}`, tag("Zeichnung"))).toBe(204);
  expect(await lege(`/vorschlag/${"v".repeat(22)}/${zweiter}`, { v: 1, text: "Größere Knöpfe", zeit: gestern.toISOString(), seite: "Stammbaum", geraet })).toBe(204);

  await page.goto("./#/auswertung");
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  const wahl = page.getByLabel("Stammbaum", { exact: true });
  await expect(wahl.locator("option")).toHaveText(["Alle", "Stammbaum 1", "Stammbaum 2 (gerade geöffnet)", "Früher"]);
  await wahl.selectOption("Stammbaum 1");
  await page.getByLabel("Name", { exact: true }).fill("Mama");
  await expect(wahl.locator("option")).toHaveText(["Alle", "Mama", "Stammbaum 2 (gerade geöffnet)", "Früher"]);
  await expect(page.getByText("Größere Knöpfe")).toBeVisible();
  await expect(page.getByText("Bild (Startseite)")).toBeVisible();
  await expect(page.getByText("Zeichnung (Startseite)")).toHaveCount(0);
  await pruefeLesbarkeit(page);

  await wahl.selectOption("Stammbaum 2 (gerade geöffnet)");
  await expect(page.getByText("Noch keine.")).toBeVisible();
  await expect(page.getByText("Bild (Startseite)")).toHaveCount(0);
  await wahl.selectOption("Früher");
  await expect(page.getByText("Zeichnung (Startseite)")).toBeVisible();
  await expect(page.getByRole("button", { name: /löschen$/ })).toHaveCount(0);
  await wahl.selectOption("Alle");
  await expect(page.getByText(/^Mama · .* · Seite „Stammbaum“ · Handy$/)).toBeVisible();
  await pruefeLesbarkeit(page);

  // Der Name bleibt auf dem Gerät.
  await page.reload();
  await expect(wahl.locator("option")).toContainText(["Mama"]);
  await wahl.selectOption("Mama");
  await page.getByRole("button", { name: "Aufzeichnung löschen" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Aufzeichnung von „Mama“ löschen?");
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(page.getByText("Aufzeichnung von „Mama“ gelöscht.")).toBeVisible();
  await expect(wahl.locator("option")).toHaveText(["Alle", "Stammbaum 1 (gerade geöffnet)", "Früher"]);
  expect(namen()).toHaveLength(2);
  expect([...kasten.speicher.daten.keys()].some((k) => k.startsWith("vorschlag:"))).toBe(false);
});

test("Genauer aufzeichnen: Maus, Felder, Pausen, Doppelklick, Datei für die Analyse", async ({ page, context, isMobile }) => {
  test.setTimeout(60_000);
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await richteNutzungEin(context, kasten);
  await beginne(page, google);
  // Wer die erste Fassung des Hinweises schon kannte, sieht die neue noch einmal.
  await page.evaluate(() => localStorage.setItem("nutzung", JSON.stringify({ ...(JSON.parse(localStorage.getItem("nutzung")!) as object), gesehen: true })));
  await page.reload();
  await page.getByRole("button", { name: "Verstanden" }).click();

  const feld = await suchfeld(page);
  await feld.fill("Peter Muster");
  await page.getByRole("option", { name: /Peter Muster/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: /Peter Muster/ })).toBeVisible();
  await page.mouse.wheel(0, 600);
  await expect.poll(async () => (await ereignisse(page)).filter((e) => e.a === "rollen").length).toBeGreaterThan(0);
  if (!isMobile) {
    await page.getByRole("button", { name: "Mehr", exact: true }).click();
    await page.keyboard.press("Escape");
  }
  // Der zweite Klick zählt auch dann, wenn die App ihn abfängt.
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).first().dblclick();
  const vorname = page.getByLabel("Vorname", { exact: true });
  // Am Handy kann zuerst nur die Liste der Abschnitte dastehen.
  const abschnitt = page.getByRole("button", { name: "Name", exact: true });
  await expect(vorname.or(abschnitt).first()).toBeVisible();
  if (!(await vorname.isVisible())) await abschnitt.click();
  await vorname.fill("Geheimerich");
  await vorname.press("Tab");
  const fertig = page.getByRole("button", { name: "Speichern und schließen" }).filter({ visible: true }).first();
  if (!isMobile) await fertig.hover();
  await page.waitForTimeout(6000);
  // Erst die nächste Regung beendet die Pause.
  await page.keyboard.press("Tab");
  const alle = await ereignisse(page);
  const von = (a: Ereignis["a"]) => alle.filter((e) => e.a === a);
  expect(von("start")[0]!.x).toBeGreaterThan(0);
  expect(von("feld").find((e) => e.w === "Vorname")).toMatchObject({ s: "geändert", n: 1 });
  expect(von("taste").map((e) => e.w)).toContain("Tab");
  expect(von("pause").some((e) => e.d! >= 5000 && (isMobile || e.w === "Maus auf Speichern und schließen"))).toBe(true);
  expect(von("knopf").some((e) => e.n === 2)).toBe(true);
  if (!isMobile) expect(von("knopf").find((e) => e.w === "Mehr")).toMatchObject({ s: "auf" });
  expect(von("sicht").some((e) => e.l!.includes("Vorname"))).toBe(true);
  // Am großen Bildschirm passt alles ins Bild.
  if (isMobile) expect(von("sicht").some((e) => e.u?.length)).toBe(true);
  if (!isMobile) expect(von("maus").some((e) => e.w === "Speichern und schließen" && e.x! > 0)).toBe(true);
  expect(JSON.stringify(alle)).not.toMatch(/Geheimerich|Peter|Muster/);

  await fertig.click();
  await page.reload();
  // Verkleinert unterwegs, in der Auswertung wieder lesbar.
  await expect.poll(() => [...kasten.speicher.daten.keys()].some((k) => k.startsWith("nutzung:"))).toBe(true);
  await page.goto("./#/auswertung");
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByRole("heading", { name: "Doppelt oder öfter geklickt" })).toBeVisible();
  await pruefeLesbarkeit(page);
  const [datei] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Für die Analyse herunterladen" }).click()]);
  expect(datei.suggestedFilename()).toMatch(/^bedienung-\d{4}-\d\d-\d\d\.json$/);
  const inhalt = readFileSync(await datei.path(), "utf8");
  const { lesehilfe, texte, tage } = JSON.parse(inhalt) as { lesehilfe: { arten: object }; texte: string[]; tage: { ereignisse: [number, string, number, object?][] }[] };
  expect(tage[0]!.ereignisse.length).toBeGreaterThan(20);
  for (const [zeit, art, text] of tage[0]!.ereignisse) {
    expect(zeit).toBeGreaterThanOrEqual(0);
    expect(Object.keys(lesehilfe.arten)).toContain(art);
    expect(texte[text]).toBeTruthy();
  }
  expect(inhalt).not.toMatch(/Geheimerich|Peter|Anna/);
});

test("Kein Name aus dem Stammbaum, egal welche Seite offen ist", async ({ page, context }) => {
  test.setTimeout(120_000);
  const google = new FalschesGoogle();
  await google.richteEin(context);
  await beginne(page, google);
  await page.getByRole("button", { name: "Verstanden" }).click();
  await page.goto("./#/personen");
  const person = (await page.locator('a[href^="#/person/"]').first().getAttribute("href"))!.split("/")[2]!;
  const seiten = [
    "", "person/%", "person/%/bearbeiten", "baum/%", "baum/alle", "personen", "verwandt/%", "aelteste/%", "faecher/%", "zeitleiste/%", "karte", "buch/%", "geburtstage", "fotowand", "zahlen",
    "kette/%", "mehr", "luecken", "teilen", "bearbeiter", "bitten/%", "ergaenzungen", "funde", "vorlesen/%", "verlauf", "vulgonamen", "hoefe", "orte", "einstellungen", "fotos", "anfang", "anfang/eltern",
  ];
  for (const seite of seiten) {
    await page.goto(`./#/${seite.replace("%", person)}`);
    await expect(page.locator("main")).toBeVisible();
    // Erst wenn auch aufgenommen ist, was auf der Seite steht.
    await expect.poll(async () => (await ereignisse(page)).findLast((e) => e.a === "seite" || e.a === "sicht")?.a, { message: seite }).toBe("sicht");
  }
  const alle = await ereignisse(page);
  const texte = [...new Set(alle.flatMap((e) => [e.w, e.o ?? "", ...(e.l ?? []), ...(e.u ?? [])]))];
  if (process.env.ZEIGE_NAMEN) console.log(alle.filter((e) => e.a === "seite" || e.a === "sicht").map((e) => (e.a === "seite" ? `\n## ${e.w}` : `${e.w}: ${[...(e.l ?? []), "||", ...(e.u ?? [])].join(" | ")}`)).join("\n"));
  const namen = new Set([...readFileSync("tests/fixtures/familie-muster.ged", "utf8").matchAll(/^\d (?:NAME|GIVN|SURN|PLAC|NICK|_MARNM) (.+)$/gm)].flatMap((t) => t[1]!.split(/[\s/,]+/)).filter((w) => w.length > 3 && !/^(Familie|Stammbaum)$/.test(w)));
  expect(namen.size).toBeGreaterThan(20);
  expect(texte.filter((t) => t.split(/[^\p{L}]+/u).some((w) => namen.has(w)))).toEqual([]);
});

test("Im Beispiel wird nichts aufgezeichnet", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Beispiel ansehen" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("./#/personen");
  await expect(page.getByRole("region", { name: "Hinweis zur Nutzung" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Verbesserung vorschlagen" })).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nutzung")))).toEqual([]);
});

test("„Person bearbeiten“: Anschauen, Mutter hinzufügen und Löschen sind kein Abbruch, Verwerfen schon", async ({ page, context }) => {
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await richteNutzungEin(context, kasten);
  await beginne(page, google);
  await page.goto("./#/personen");
  await page.getByRole("main").getByRole("link", { name: /Thomas Muster/ }).first().click();
  await page.waitForURL(/person\//);
  const person = page.url().replace(/\?.*/, "");
  const ablauf = async () => (await ereignisse(page)).filter((e) => e.w === "Person bearbeiten" && ["anfang", "fertig", "abbruch"].includes(e.a)).map((e) => e.a);
  const vorname = page.getByLabel("Vorname", { exact: true });
  const oeffne = async (abschnitt: string) => {
    await page.goto(`${person}/bearbeiten?abschnitt=${abschnitt}`);
    await expect(page.getByRole("button", { name: /^(Fertig|Speichern und schließen)$/ })).toBeVisible();
  };

  await oeffne("familie");
  await page.getByRole("button", { name: "Art der Elternschaft" }).click();
  const fenster = page.getByRole("dialog");
  await fenster.getByLabel("Ingrid Muster ist").selectOption("stief");
  await fenster.getByRole("button", { name: "Weitere Mutter" }).click();
  await fenster.getByLabel("Verhältnis zum Kind").selectOption({ label: "Leibliche Mutter" });
  await fenster.getByRole("radio", { name: "Friedrich Muster" }).check();
  await fenster.getByLabel("Vorname").fill("Berta");
  await fenster.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await expect(fenster).toHaveCount(0);
  await page.goto(person);
  // Zurückgetippt ist nichts mehr offen.
  await oeffne("name");
  await vorname.fill("Tom");
  await vorname.fill("Thomas");
  await page.goto(person);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Thomas/);
  expect(await ablauf()).toEqual(["anfang"]);
  const namen = (await ereignisse(page)).filter((e) => e.a === "fenster" || e.a === "feld").map((e) => e.w);
  expect(namen).toContain("Verhältnis zum Kind");
  expect(namen).toContain("Weitere Eltern: Mutter hinzufügen");
  expect(namen.filter((n) => /ohne Namen/.test(n))).toEqual([]);
  expect(await mitschrift(page)).not.toContain("Friedrich");

  // Nach dem Speichern beginnt mit der nächsten Änderung ein neuer Ablauf.
  await oeffne("name");
  await vorname.fill("Tom");
  await page.getByRole("button", { name: "Speichern und weiter" }).click();
  await expect.poll(ablauf).toEqual(["anfang", "anfang", "fertig"]);
  await page.goto(person);
  await page.getByRole("link", { name: /^Lebensgeschichte bearbeiten|^Bearbeiten/ }).first().click();
  const abschnitt = page.getByRole("button", { name: /^Name/ }).or(page.getByRole("link", { name: /^Name/ }));
  if (!(await vorname.isVisible())) await abschnitt.first().click();
  await vorname.fill("Theo");
  await page.getByRole("button", { name: "Abbrechen", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Verwerfen|verwerfen/ }).click();
  await expect.poll(ablauf).toEqual(["anfang", "anfang", "fertig", "anfang", "abbruch"]);

  await oeffne("vertraulich");
  const loesche = page.getByRole("button", { name: "Person löschen" });
  if (!(await loesche.first().isVisible())) await page.goto(`${person}/bearbeiten`);
  await loesche.first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page).not.toHaveURL(/bearbeiten/);
  expect((await ablauf()).filter((a) => a === "abbruch")).toHaveLength(1);
});
