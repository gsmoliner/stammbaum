import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

/** Kleiner Laptop: breit, aber niedrig. Am Handy gibt es das nicht. */
test.skip(({ isMobile }) => isMobile);
test.use({ viewport: { width: 1366, height: 625 } });
test.beforeEach(({ context }) => context.route(/google/, (anfrage) => anfrage.abort()));

const zoomDaneben = async (page: Page, flaeche: { x: number }) => {
  for (const name of ["Verkleinern", "Vergrößern", "Ansicht zurücksetzen"]) {
    const knopf = (await page.getByRole("button", { name }).boundingBox())!;
    expect(knopf.x + knopf.width).toBeLessThanOrEqual(flaeche.x);
  }
};

const beispiel = (page: Page) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));

for (const [name, adresse] of Object.entries({
  Startseite: "./",
  Personenkarte: "./#/person/p_maria",
  Bearbeiten: "./#/person/p_maria/bearbeiten",
  Baum: "./#/baum/p_friedrich",
  "Ganzer Stammbaum": "./#/baum/alle",
  Fächer: "./#/faecher/p_peter",
  Leiter: "./#/faecher/p_friedrich?art=leiter",
})) {
  test(`Niedriges Fenster, ${name}: gut lesbar`, async ({ page }) => {
    await beispiel(page);
    await page.goto(adresse);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await pruefeLesbarkeit(page);
    // Schmaler, als die Leisten in einer Zeile brauchen.
    await page.setViewportSize({ width: 1024, height: 600 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("Niedriges Fenster: im geführten Anfang ist „Weiter“ in jedem Schritt zu sehen", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Leer beginnen" }).click();
  const weiter = page.getByRole("button", { name: "Weiter", exact: true });
  await expect(weiter).toBeInViewport({ ratio: 1 });
  await page.getByLabel("Vorname").fill("Hanna");
  await page.getByLabel("Nachname bei Geburt").fill("Muster");
  await weiter.click();
  await expect(weiter).toBeInViewport({ ratio: 1 });
  await weiter.click();
  await expect(page.getByRole("heading", { level: 2, name: "Wer sind deine Eltern?" })).toBeVisible();
  // „Eintragen“ steht hier außerhalb des Formulars, muss es aber absenden, auch mit der Eingabetaste.
  await page.getByLabel("Vorname").fill("Josef");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByLabel("Vorname").fill("Anna");
  await page.getByLabel("Ja", { exact: true }).check();
  await expect(page.getByLabel("Wie hieß Anna danach?")).toBeInViewport({ ratio: 1 });
  await expect(weiter).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Hinzufügen", exact: true })).toBeInViewport({ ratio: 1 });
  await page.getByLabel("Vorname").press("Enter");
  await expect(page.getByText("Mutter und Vater stehen schon da.")).toBeVisible();
  await expect(weiter).toBeInViewport({ ratio: 1 });
  await weiter.click();
  await weiter.click();
  await expect(page.getByRole("heading", { level: 2, name: "Wer sind deine Großeltern?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fertig" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Hinzufügen", exact: true })).toBeInViewport({ ratio: 1 });
  await pruefeLesbarkeit(page);
  // Der rote Hinweis ist eine Zeile, der Knopf darin sagt vorgelesen alles.
  await expect(page.getByRole("button", { name: "In Google Drive sichern" }).filter({ visible: true })).toHaveText("Sichern");
});

test("Niedriges Fenster: Der Baum beginnt ganz sichtbar, die Zoom-Knöpfe stehen daneben", async ({ page }) => {
  await beispiel(page);
  await page.goto("./#/baum/p_friedrich");
  const flaeche = (await page.getByRole("group", { name: /^Stammbaum, mit der Maus/ }).boundingBox())!;
  const kaesten = await page.locator("[data-person]").evaluateAll((alle) => alle.map((k) => k.getBoundingClientRect().toJSON() as DOMRect));
  expect(kaesten.length).toBeGreaterThan(5);
  await zoomDaneben(page, flaeche);
  for (const k of kaesten) {
    expect(k.top).toBeGreaterThanOrEqual(flaeche.y);
    expect(k.bottom).toBeLessThanOrEqual(flaeche.y + flaeche.height);
  }
});

test("Niedriges Fenster: Beim Bearbeiten bleibt die ganze Liste der Abschnitte zu sehen", async ({ page }) => {
  await beispiel(page);
  await page.goto("./#/person/p_maria/bearbeiten");
  const liste = page.getByRole("navigation", { name: "Abschnitte" });
  await expect(liste.getByRole("button", { name: "Name", exact: true })).toHaveAttribute("aria-current", "true");
  await expect(liste.getByRole("button")).toHaveCount(8);
  for (const name of ["Vertrauliches und Gäste", "Leben", "Name"]) {
    await liste.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("form").getByRole("heading", { level: 2, name, exact: true })).toBeInViewport({ ratio: 1 });
    await expect(liste).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: "Speichern und schließen" })).toBeInViewport({ ratio: 1 });
  }
});

test("Niedriges Fenster, ganzer Stammbaum: Überblick klein in der Ecke, nur solange nicht alles zu sehen ist", async ({ page }) => {
  await beispiel(page);
  await page.goto("./#/baum/alle");
  const flaeche = (await page.getByRole("group", { name: /^Ganzer Stammbaum, mit der Maus/ }).boundingBox())!;
  const ueberblick = page.locator("[data-ueberblick]");
  await zoomDaneben(page, flaeche);
  const klein = (await ueberblick.boundingBox())!;
  expect(klein.height).toBeLessThan(100);
  expect(klein.width).toBeLessThan(300);
  expect(flaeche.height).toBeGreaterThan(500);
  // Ein Klick darauf springt an die Stelle, statt das Bild darunter zu ziehen.
  await expect(page.locator('[data-person="p_sabine"]')).not.toBeInViewport();
  await ueberblick.click({ position: { x: klein.width * 0.7, y: klein.height - 20 } });
  await expect(page.locator('[data-person="p_sabine"]')).toBeInViewport();
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Verkleinern" }).click();
  await page.getByRole("button", { name: "Ansicht zurücksetzen" }).click();
  await expect(ueberblick).toBeVisible();
});

test("Niedriges Fenster, Familie: Partner und Kinder ohne Rollen, drei Knöpfe in einer Zeile", async ({ page }) => {
  await beispiel(page);
  await page.addInitScript(() => localStorage.setItem("anzeige", JSON.stringify({ groesse: "kompakt", fassung: 2 })));
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.goto("./#/baum/p_karl");
  await page.getByRole("navigation", { name: "Ansicht" }).getByRole("link", { name: "Familie" }).click();
  const main = page.getByRole("main");
  for (const name of [/^F? ?Friedrich Muster/, /Rosa Muster/, /Johanna Modell/]) await expect(main.getByRole("link", { name })).toBeInViewport({ ratio: 1 });
  await expect(main.getByRole("button", { name: "Kind hinzufügen" })).toBeInViewport({ ratio: 1 });
  const zeilen = await main.getByRole("region", { name: /^Karl/ }).getByText(/^(Ganz|Personenseite)/).evaluateAll((alle) => alle.map((k) => Math.round(k.getBoundingClientRect().y)));
  expect(zeilen).toHaveLength(3);
  expect(new Set(zeilen).size).toBe(1);
  await pruefeLesbarkeit(page);
});

test("Niedriges Fenster, Startseite: „Heute in der Familie“ steht unter dem Beginn des Stammbaums", async ({ page }) => {
  await beispiel(page);
  await page.goto("./#/person/p_peter");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("navigation", { name: "Hauptmenü" }).getByRole("link", { name: "Startseite" }).click();
  const lage = async (name: string) => (await page.getByRole("region", { name, exact: true }).boundingBox())!;
  const [stamm, zuletzt, heute] = [await lage("Stammbaum"), await lage("Zuletzt angesehen"), await lage("Heute in der Familie")];
  expect(heute.x).toBe(stamm.x);
  expect(heute.x + heute.width).toBeLessThan(zuletzt.x);
  expect(heute.y).toBeLessThan(zuletzt.y + zuletzt.height);
  await pruefeLesbarkeit(page);
});

test("Niedriges Fenster: Weg in der Seitenleiste, oben eine Zeile nur nach einer Änderung", async ({ page }) => {
  await beispiel(page);
  await page.goto("./#/person/p_peter");
  // Erst wenn die Seite steht, zählt sie als besucht.
  await expect(page.getByRole("heading", { level: 1, name: "Peter Muster" })).toBeVisible();
  await page.goto("./#/person/p_maria");
  await expect(page.getByRole("heading", { level: 1, name: /^Maria/ })).toBeVisible();
  const oben = async () => (await page.getByRole("main").boundingBox())!.y;
  expect(await oben()).toBe(0);
  const weg = page.getByRole("navigation", { name: "Weg" }).filter({ visible: true });
  await weg.getByRole("button", { name: "Zuletzt besucht" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Peter Muster/ }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Peter Muster" })).toBeVisible();
  await weg.getByRole("button", { name: /^Zurück zu Maria/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Maria/ })).toBeVisible();
  // Passt neben „Zurück“ in eine Zeile.
  expect((await weg.boundingBox())!.height).toBeLessThan(50);
  await weg.getByRole("link", { name: "Zurück zu Friedrich Muster" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Friedrich Muster" })).toBeVisible();

  await page.goto("./#/person/p_peter/bearbeiten");
  await page.getByLabel("Vorname", { exact: true }).fill("Petrus");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  const zurueck = page.getByRole("button", { name: "Rückgängig" }).filter({ visible: true });
  await expect(zurueck).toBeVisible();
  expect(await oben()).toBeGreaterThan(30);
  await pruefeLesbarkeit(page);
  await page.getByRole("button", { name: "Hinweis schließen" }).click();
  await expect(zurueck).toBeHidden();
  expect(await oben()).toBe(0);
});
