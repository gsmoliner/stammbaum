import { expect, test } from "@playwright/test";
import { Briefkasten, CODE } from "./briefkasten";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

interface Link { schlitz?: string; vorschlaege?: false }

test("Familien-Link: Gast schlägt etwas vor, Eigentümer übernimmt einzeln, abschalten", async ({ page, context, browser }) => {
  test.setTimeout(90_000);
  const google = new FalschesGoogle();
  const kasten = new Briefkasten();
  await google.richteEin(context);
  await kasten.richteEin(context);
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  const link = () => JSON.parse(google.finde("familien-link.json")[0]!.inhalt) as Link;

  // Link ohne Briefkasten, wie alle bisher verteilten.
  await page.goto("./#/teilen");
  await expect(page.getByRole("heading", { name: "Briefkasten verbinden" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Gäste können Ergänzungen vorschlagen" })).toBeChecked();
  await page.getByLabel(/^Mindestens/).fill("Haus-Baum-Wiese-12");
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByText("Der Link ist fertig.")).toBeVisible({ timeout: 15_000 });
  expect(link().schlitz).toBeUndefined();
  const adresse = await page.getByText(/#\/f\/d\d+$/).innerText();

  const fremdes = await browser.newContext(test.info().project.use);
  await google.richteEin(fremdes);
  await kasten.richteEin(fremdes);
  const gast = await fremdes.newPage();
  await gast.goto(adresse);
  await gast.getByLabel("Passwort").fill("haus baum wiese 12");
  await gast.getByRole("button", { name: "Stammbaum öffnen" }).click();
  await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible({ timeout: 15_000 });
  await (await suchfeld(gast)).fill("Peter Mus");
  await gast.getByRole("option", { name: /Peter Muster/ }).click();
  await expect(gast).toHaveURL(/#\/baum\//);
  await gast.goto(adresse.replace(/#.*/, "#/"));
  await expect(gast.getByRole("heading", { level: 1, name: "Hallo Peter!" })).toBeVisible({ timeout: 15_000 });
  await (await suchfeld(gast)).fill("Johann Muster");
  await gast.getByRole("option", { name: /^Johann Muster/ }).first().click();
  await expect(gast.getByRole("heading", { level: 1, name: /Johann Muster/ })).toBeVisible();
  const zeile = gast.getByRole("link", { name: "Etwas ergänzen oder berichtigen" });
  await expect(zeile).toHaveCount(0);

  // Code eingeben genügt: Beim nächsten Öffnen bekommt der alte Link die Zeile, die Adresse bleibt.
  await page.getByLabel("Code des Briefkastens").fill(CODE);
  await page.getByRole("button", { name: "Verbinden" }).click();
  await expect(page.getByText("Der Link hat die Zeile noch nicht.", { exact: false })).toBeVisible();
  await pruefeLesbarkeit(page);
  // Die letzte Änderung ist schon länger her, sonst wartet die App fünf Minuten Ruhe ab.
  const datei = google.finde("stammbaum.json")[0]!;
  const baum = JSON.parse(datei.inhalt) as { meta: { geaendert: string } };
  baum.meta.geaendert = new Date(Date.now() - 3_600_000).toISOString();
  google.aendere(datei.id, JSON.stringify(baum));
  await page.reload();
  await expect.poll(() => link().schlitz, { timeout: 15_000 }).toMatch(/^[\w-]{22}$/);
  await gast.reload();
  await expect(zeile).toBeVisible({ timeout: 15_000 });
  await pruefeLesbarkeit(gast);

  await zeile.click();
  await expect(gast.getByRole("heading", { level: 1, name: "Etwas zu Johann Muster" })).toBeVisible();
  // Kurz: ein Textfeld, dazu nur Name und Quelle.
  await expect(gast.getByRole("textbox")).toHaveCount(3);
  await expect(gast.getByLabel("Dein Name")).toHaveValue("Peter Muster");
  await pruefeLesbarkeit(gast);
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("alert")).toContainText("nichts ausgefüllt");
  await gast.getByLabel("Was fehlt oder stimmt nicht?").fill("Er war auch Musikant.");
  await gast.getByLabel(/^Woher weißt du das/).fill("Taufbuch");
  await gast.getByRole("button", { name: "Geburt", exact: true }).click();
  await expect(gast.getByText("Jetzt steht da:").first()).toBeVisible();
  await gast.getByLabel("Geburtsort").fill("Neudorf");
  await gast.getByRole("button", { name: "Beruf", exact: true }).click();
  await gast.getByLabel("Ausbildung").fill("Musterschule");
  // Wieder zugeklappt heißt: nicht schicken.
  await gast.getByRole("button", { name: "Wohnort", exact: true }).click();
  await gast.getByRole("textbox", { name: "Wohnort" }).fill("Irrtum");
  await gast.getByRole("button", { name: "Wohnort", exact: true }).click();
  await expect(gast.getByText("Zugeklappt und deshalb nicht dabei: Wohnort.")).toBeVisible();
  await gast.getByRole("button", { name: "Fehlende Person" }).click();
  // Text bleibt beim Weggehen stehen, Fotos nicht: davor wird gefragt.
  await gast.getByRole("button", { name: "Fotos", exact: true }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await gast.getByLabel("Foto dazugeben").setInputFiles({ name: "1.png", mimeType: "image/png", buffer: png });
  await expect(gast.getByRole("img", { name: /^Foto 1 zu/ })).toBeVisible();
  await gast.getByRole("link", { name: "Abbrechen" }).click();
  await expect(gast.getByRole("alertdialog", { name: "Eingaben verwerfen?" })).toContainText("Die Fotos sind noch nicht abgeschickt");
  await gast.getByRole("button", { name: "Weiter bearbeiten" }).click();
  await gast.getByRole("button", { name: "Foto 1 entfernen" }).click();
  await gast.getByRole("button", { name: "Fotos", exact: true }).click();
  await gast.reload();
  await expect(gast.getByLabel("Geburtsort")).toHaveValue("Neudorf", { timeout: 15_000 });
  await pruefeLesbarkeit(gast);
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("heading", { level: 1, name: "Vielen Dank!" })).toBeVisible();
  await pruefeLesbarkeit(gast);
  // Ein zweiter Vorschlag verdrängt den ersten nicht.
  await gast.getByRole("button", { name: "Noch etwas vorschlagen" }).click();
  await expect(gast.getByLabel("Was fehlt oder stimmt nicht?")).toHaveValue("");
  await gast.getByLabel("Was fehlt oder stimmt nicht?").fill("Noch ein Gedanke.");
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("heading", { level: 1, name: "Vielen Dank!" })).toBeVisible();
  const briefe = () => [...kasten.speicher.daten].filter(([k]) => k.startsWith("brief:"));
  expect(briefe()).toHaveLength(2);
  expect(briefe().map(([, v]) => Buffer.from(v.wert).toString("latin1")).join()).not.toMatch(/Johann|Peter|Neudorf/);

  await page.goto("./#/ergaenzungen");
  await expect(page.getByRole("link", { name: "Antwort zu Johann Muster ansehen" })).toHaveCount(2, { timeout: 15_000 });
  await expect(page.getByText("Vorschlag von Peter Muster", { exact: false })).toHaveCount(2);
  await expect.poll(() => briefe().length).toBe(0);
  await pruefeLesbarkeit(page);
  // Welcher zuerst abgeholt wurde, ist Zufall.
  const ansehen = page.getByRole("link", { name: "Antwort zu Johann Muster ansehen" });
  await ansehen.first().click();
  await expect(page.getByText(/Noch ein Gedanke|Er war auch Musikant/)).toBeVisible();
  if (await page.getByText("Noch ein Gedanke.").isVisible()) {
    await page.goto("./#/ergaenzungen");
    await ansehen.last().click();
  }
  await expect(page.getByText("Woher: Taufbuch")).toBeVisible();
  const [ort, ausbildung] = [page.getByRole("checkbox", { name: /Geburtsort/ }), page.getByRole("checkbox", { name: /Ausbildung/ })];
  // Was etwas ersetzt, ist nie vorgewählt und zeigt den bisherigen Wert.
  await expect(ort).not.toBeChecked();
  await expect(page.getByRole("listitem").filter({ hasText: "Neudorf" })).toContainText("Bisher:");
  await expect(page.getByRole("checkbox", { name: /Irrtum/ })).toHaveCount(0);
  await expect(ausbildung).toBeChecked();
  await pruefeLesbarkeit(page);
  await ausbildung.uncheck();
  await ort.check();
  await page.getByRole("button", { name: "1 Angabe übernehmen" }).click();
  // Es wartet noch eine Antwort, zur Person führt der Knopf daneben.
  await page.getByRole("link", { name: "Zu Johann Muster" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Johann Muster/ })).toBeVisible();
  await expect(page.getByText("Neudorf").first()).toBeVisible();
  await expect(page.getByText("Musterschule")).toHaveCount(0);

  // Abschalten: Die Zeile verschwindet, und auch eine noch offene Seite kann nichts mehr einwerfen.
  await gast.getByRole("button", { name: "Noch etwas vorschlagen" }).click();
  await page.goto("./#/teilen");
  await page.getByRole("switch", { name: "Gäste können Ergänzungen vorschlagen" }).click();
  await page.getByRole("button", { name: "Änderungen übernehmen" }).click();
  await expect(page.getByText("Der Link zeigt jetzt den neuesten Stand.")).toBeVisible({ timeout: 15_000 });
  expect(link()).toMatchObject({ vorschlaege: false });
  expect(link().schlitz).toBeUndefined();
  await gast.getByLabel("Was fehlt oder stimmt nicht?").fill("Zu spät");
  await gast.getByRole("button", { name: "Abschicken" }).click();
  await expect(gast.getByRole("alert")).toContainText("lässt sich gerade nichts vorschlagen");
  await gast.goto(gast.url().replace("/vorschlagen/", "/person/"));
  await gast.reload();
  await expect(gast.getByRole("heading", { level: 1, name: /Johann Muster/ })).toBeVisible({ timeout: 15_000 });
  await expect(zeile).toHaveCount(0);
  await fremdes.close();
});
