import { readFileSync } from "node:fs";
import { expect, test as basis, type Page } from "@playwright/test";
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";
import { suchfeld } from "./suche";

const test = basis.extend<{ google: FalschesGoogle }>({
  google: async ({ context }, nutze) => {
    const google = new FalschesGoogle();
    await google.richteEin(context);
    await nutze(google);
  },
});

/** Einfarbiges Bild, im Browser gemalt, damit keine Bilddateien im Repo liegen. */
async function bild(page: Page, name: string, farbe: string, breite = 2400, hoehe = 1800) {
  const daten = await page.evaluate(
    ([f, b, h]) => {
      const flaeche = Object.assign(document.createElement("canvas"), { width: b, height: h });
      const stift = flaeche.getContext("2d")!;
      stift.fillStyle = f as string;
      stift.fillRect(0, 0, b as number, h as number);
      return flaeche.toDataURL("image/jpeg").split(",")[1]!;
    },
    [farbe, breite, hoehe],
  );
  return { name, mimeType: "image/jpeg", buffer: Buffer.from(daten, "base64") };
}

const sammlungen = (google: FalschesGoogle) =>
  google.finde(/^fotos-\d\.json$/).flatMap((d) => Object.values((JSON.parse(d.inhalt) as { fotos: Record<string, { art: string }> }).fotos));

test("viele Fotos: Vorschlag, bestätigen, in Drive samt Original, auf dem zweiten Gerät sichtbar", async ({ page, google, browser }) => {
  // Fotoverknüpfung wie aus WinAhnen bei Friedrich Muster.
  const ged = readFileSync("tests/fixtures/familie-muster.ged", "utf8").replace(
    /(1 NAME Friedrich \/Muster\/\r?\n)/,
    "$11 OBJE\n2 FORM jpg\n2 FILE C:\\Bilder\\Ahnenfotos\\Fritz am Hof.jpg\n",
  );
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles({ name: "muster.ged", mimeType: "text/plain", buffer: Buffer.from(ged) });
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Unser Ahnenbuch" })).toBeVisible();

  await page.goto("./#/fotos");
  await page.getByLabel(/^Fotos auswählen/).setInputFiles([
    await bild(page, "fritz am hof.JPG", "#7a5"),
    await bild(page, "Thomas Muster 1.jpg", "#57a"),
    await bild(page, "IMG_1234.jpg", "#a75"),
    { name: "Liste.txt", mimeType: "text/plain", buffer: Buffer.from("kein Bild") },
  ]);
  await expect(page.getByRole("alert")).toHaveText("Keine lesbaren Bilder: Liste.txt");
  await expect(page.getByText("1 von 3 Fotos sind zugeordnet.")).toBeVisible();
  // Der Vorschlag ist eine Frage, ein Häkchen steht nur bei zugeordneten Fotos.
  const vorgeschlagen = page.getByRole("listitem").filter({ hasText: "Thomas Muster 1.jpg" });
  await expect(vorgeschlagen).toContainText("Ist das Thomas Muster");
  await expect(vorgeschlagen.locator("svg")).toHaveCount(0);
  await page.getByRole("button", { name: "Ja, zuordnen: Thomas Muster für Thomas Muster 1.jpg" }).click();
  await expect(vorgeschlagen.locator("svg")).toHaveCount(1);
  await expect(page.getByText("2 von 3 Fotos sind zugeordnet.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "2 Fotos übernehmen" }).click();

  await expect.poll(() => google.finde(/\.jpg$/i).map((d) => d.name).sort()).toEqual(["Thomas Muster 1.jpg", "fritz am hof.JPG"]);
  expect(google.finde(/^fotos-\d\.json$/)).toHaveLength(8);
  expect(sammlungen(google).map((f) => f.art)).toEqual(["image/jpeg", "image/jpeg"]);
  await expect(page.getByText(/noch nicht in Google Drive/)).toBeHidden();

  const zweites = await browser.newContext();
  await google.richteEin(zweites);
  const handy = await zweites.newPage();
  await handy.goto("http://localhost:4173/stammbaum/");
  await handy.getByRole("button", { name: "Mit Google anmelden" }).click();
  await expect(handy.getByText("31 Personen · 10 Familien")).toBeVisible();
  await handy.goto("http://localhost:4173/stammbaum/#/personen");
  await handy.getByRole("main").getByRole("link", { name: /Friedrich Muster/ }).click();
  const foto = handy.getByRole("button", { name: /ansehen$/ }).locator("img");
  await expect.poll(() => foto.evaluate((b: HTMLImageElement) => b.naturalWidth)).toBe(1600);
  await zweites.close();

  // Ein zweites Mal gewählt, wird nichts doppelt.
  await page.goto("./#/fotos");
  await page.getByLabel(/^Fotos auswählen/).setInputFiles(await bild(page, "fritz am hof.JPG", "#7a5"));
  await expect(page.getByText("Dieses Foto gibt es schon. Wird übersprungen.")).toBeVisible();
});

test("Foto auf der Personenkarte: hinzufügen, beschriften, löschen und zurückholen", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Beispiel ansehen" }).click();
  await page.goto("./#/person/p_friedrich");
  await page.getByLabel("Foto hinzufügen").setInputFiles(await bild(page, "a.jpg", "#7a5", 600, 900));
  await page.getByRole("button", { name: "Foto von Friedrich Muster ansehen" }).click();
  await page.getByRole("button", { name: "Titel, Datum, Personen" }).click();
  await page.getByLabel("Titel").fill("Vor dem Hof");
  await page.getByLabel("Aufgenommen").fill("um 1965");
  await page.getByRole("button", { name: "Hauptfoto von Friedrich Muster" }).click();
  await page.getByRole("button", { name: "Weitere Person" }).click();
  await page.getByRole("combobox").last().fill("Peter Mus");
  await page.getByRole("option", { name: /Peter Muster/ }).click();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Speichern" }).click();
  await page.getByRole("button", { name: "Vor dem Hof ansehen" }).click();
  await expect(page.getByText("um 1965 · ")).toContainText("Peter Muster");
  await page.getByRole("button", { name: "Foto löschen" }).click();
  await page.getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(page.getByRole("button", { name: "Vor dem Hof ansehen" })).toBeHidden();
  await page.goto("./#/einstellungen");
  await page.getByRole("button", { name: /Foto Vor dem Hof/ }).click();
  await page.goto("./#/person/p_peter");
  await expect(page.getByRole("button", { name: "Vor dem Hof ansehen" })).toBeVisible();
});

test("Dokumente: ablegen, freigeben, auf dem zweiten Gerät und als Gast öffnen", async ({ page, google, browser }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  const oeffne = async (seite: Page) => {
    await (await suchfeld(seite)).fill("Johann Mus");
    await seite.getByRole("option", { name: /^Johann Muster/ }).first().click();
    await expect(seite.getByRole("heading", { level: 1, name: "Johann Muster" })).toBeVisible();
  };
  await oeffne(page);

  const feld = page.getByLabel("Dokument hinzufügen");
  await feld.setInputFiles({ name: "film.mp4", mimeType: "video/mp4", buffer: Buffer.from("x") });
  await expect(page.getByText("Diese Datei kennt die App nicht.")).toBeVisible();
  await feld.setInputFiles({ name: "scan0001.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 Taufschein".padEnd(2_100_000)) });
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Titel").fill("Taufschein");
  await dialog.getByRole("switch").click();
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Speichern" }).click();

  await feld.setInputFiles(await bild(page, "brief.jpg", "#a75", 600, 900));
  await dialog.getByLabel("Titel").fill("Brief an Theresia");
  await dialog.getByLabel("Art").selectOption("Brief");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("button", { name: /^Brief an Theresia/ })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: /^Brief an Theresia/ }).click();
  await expect(dialog.getByText("Gäste sehen es nicht.")).toBeVisible();
  await expect(dialog.getByRole("img", { name: "Brief an Theresia" })).toBeVisible();
  await page.keyboard.press("Escape");

  await expect.poll(() => google.finde("scan0001.pdf").length + google.finde("brief.jpg").length, { timeout: 15_000 }).toBe(2);
  const ordner = google.finde("Dokumente");
  expect(ordner).toHaveLength(1);
  expect(google.finde("scan0001.pdf")[0]!.parents).toEqual([ordner[0]!.id]);
  // Große PDF bleiben aus den Sammeldateien heraus, die jedes Gerät ganz lädt.
  expect(sammlungen(google)).toHaveLength(1);
  await expect.poll(() => google.finde("stammbaum.json")[0]!.inhalt).toContain("Brief an Theresia");

  // Das zweite Gerät lädt das PDF erst beim Öffnen.
  const zweites = await browser.newContext(test.info().project.use);
  await google.richteEin(zweites);
  const handy = await zweites.newPage();
  await handy.goto("http://localhost:4173/stammbaum/");
  await handy.getByRole("button", { name: "Mit Google anmelden" }).click();
  await oeffne(handy);
  await handy.getByRole("button", { name: /^Taufschein/ }).click();
  const pdf = handy.getByRole("link", { name: "PDF öffnen" });
  await expect(pdf).toBeVisible({ timeout: 10_000 });
  expect(await pdf.evaluate(async (a: HTMLAnchorElement) => { const b = await (await fetch(a.href)).blob(); return [b.type, (await b.text()).trimEnd()]; })).toEqual(["application/pdf", "%PDF-1.4 Taufschein"]);

  await page.goto("./#/teilen");
  await page.getByLabel(/^Mindestens/).fill("Haus-Baum-Wiese-12");
  await page.getByRole("button", { name: "Link erstellen" }).click();
  await expect(page.getByText("Der Link ist fertig.")).toBeVisible({ timeout: 15_000 });
  const gast = await zweites.newPage();
  await gast.goto(await page.getByText(/#\/f\/d\d+$/).innerText());
  await gast.getByLabel("Passwort").fill("haus baum wiese 12");
  await gast.getByRole("button", { name: "Stammbaum öffnen" }).click();
  await expect(gast.getByRole("heading", { name: "Wer bist du?" })).toBeVisible({ timeout: 15_000 });
  await gast.goto("http://localhost:4173/stammbaum/#/personen");
  await gast.getByRole("main").getByRole("link", { name: /^Johann Muster/ }).first().click();
  await expect(gast.getByRole("button", { name: /^Taufschein/ })).toBeVisible();
  await expect(gast.getByRole("button", { name: /^Brief/ })).toHaveCount(0);
  await expect(gast.getByText("Dokument hinzufügen")).toHaveCount(0);
  await gast.getByRole("button", { name: /^Taufschein/ }).click();
  await expect(gast.getByRole("link", { name: "PDF öffnen" })).toBeVisible();
  await expect(gast.getByRole("button", { name: "Angaben und Freigabe" })).toHaveCount(0);
  await zweites.close();
});

test("Fotowand: ein Klick zeigt das Bild groß, von dort geht es zur Person", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Beispiel ansehen" }).click();
  for (const [id, name, farbe, breite] of [["p_peter", "a.jpg", "#7a5", 900], ["p_johann", "b.jpg", "#57a", 450]] as const) {
    await page.goto(`./#/person/${id}`);
    await page.getByLabel("Foto hinzufügen").setInputFiles(await bild(page, name, farbe, breite, 600));
    await expect(page.getByRole("button", { name: /^Foto von .* ansehen$/ })).toBeVisible();
  }
  // Peters Foto zeigt auch seinen Vater.
  await page.goto("./#/person/p_peter");
  await page.getByRole("button", { name: "Foto von Peter Muster ansehen" }).click();
  await page.getByRole("button", { name: "Titel, Datum, Personen" }).click();
  await page.getByLabel("Titel").fill("Im Garten");
  await page.getByRole("button", { name: "Weitere Person" }).click();
  await page.getByRole("combobox").last().fill("Friedrich Mus");
  await page.getByRole("option", { name: /Friedrich Muster/ }).click();
  await page.getByRole("button", { name: "Speichern" }).click();

  await page.goto("./#/fotowand");
  const fotos = page.getByRole("list", { name: "Fotos" });
  await expect(page.getByText(/^2 Fotos/)).toBeVisible();
  await expect(fotos.getByRole("listitem").first()).toContainText("Johann Muster");
  await pruefeLesbarkeit(page);
  await fotos.getByRole("button", { name: /Friedrich Muster und Peter Muster/ }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Im Garten" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.getByRole("dialog").getByRole("link", { name: /Peter Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Peter Muster" })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: /Zurück zur Fotowand/ }).click();
  await fotos.getByRole("button", { name: "Johann Muster" }).click();
  await expect(page.getByText("1 Person ist auf diesem Foto.")).toBeVisible();
  await page.getByRole("dialog").getByRole("link", { name: /Johann Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Johann Muster" })).toBeVisible();
});

test("Fehlt zu einem Foto das Bild, lässt sich der Eintrag löschen, oder es geht zu „Fotos hinzufügen“", async ({ page }) => {
  const ged = readFileSync("tests/fixtures/familie-muster.ged", "utf8").replace(/(1 NAME Friedrich \/Muster\/\r?\n)/, "$11 OBJE\n2 FORM jpg\n2 FILE C:\\Bilder\\Fritz am Hof.jpg\n");
  await page.goto("./");
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles({ name: "muster.ged", mimeType: "text/plain", buffer: Buffer.from(ged) });
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Unser Ahnenbuch" })).toBeVisible();
  await page.goto("./#/personen");
  await page.getByRole("main").getByRole("link", { name: /Friedrich Muster/ }).click();
  const fehlt = page.getByRole("button", { name: "Fehlendes Bild Fritz am Hof.jpg" });
  const seite = page.url();
  await fehlt.click();
  const fenster = page.getByRole("dialog");
  await pruefeLesbarkeit(page);
  if (process.env.BILDER) await page.screenshot({ path: `${process.env.BILDER}/${test.info().project.name}-1-foto-fehlt.png` });
  await fenster.getByRole("button", { name: "Fotos hinzufügen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Fotos hinzufügen" })).toBeVisible();
  await page.goto(seite);
  await fehlt.click();
  await fenster.getByRole("button", { name: "Foto löschen" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Ein Bild dazu gibt es auf diesem Gerät nicht.");
  await page.getByRole("button", { name: "Löschen", exact: true }).click();
  await expect(fehlt).toBeHidden();
  await page.getByRole("button", { name: "Rückgängig" }).first().click();
  await expect(fehlt).toBeVisible();
});

test("Fotos lassen sich überall auf der Seite ablegen, auch im halben Fenster", async ({ page, isMobile }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  if (!isMobile) await page.setViewportSize({ width: 720, height: 850 });
  await page.goto("./#/fotos");
  await expect(page.getByText("oder aus dem Ordner hierher ziehen")).toBeVisible({ visible: !isMobile });
  await pruefeLesbarkeit(page);
  if (process.env.BILDER) await page.screenshot({ path: `${process.env.BILDER}/${test.info().project.name}-2-fotos.png` });
  const { buffer } = await bild(page, "IMG_1.jpg", "#7a5", 300, 200);
  const angenommen = await page.getByRole("heading", { level: 1 }).evaluate((ziel, daten) => {
    const paket = new DataTransfer();
    paket.items.add(new File([Uint8Array.from(atob(daten), (z) => z.charCodeAt(0))], "IMG_1.jpg", { type: "image/jpeg" }));
    return ["dragover", "drop"].map((art) => !ziel.dispatchEvent(new DragEvent(art, { bubbles: true, cancelable: true, dataTransfer: paket })));
  }, buffer.toString("base64"));
  expect(angenommen).toEqual([true, true]);
  await expect(page.getByText("0 von 1 Fotos sind zugeordnet.")).toBeVisible();
});
