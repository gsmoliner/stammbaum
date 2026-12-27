import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

/** Kleiner Laptop: breit, aber niedrig. Am Handy gibt es das nicht. */
test.skip(({ isMobile }) => isMobile);
test.use({ viewport: { width: 1366, height: 625 } });
test.beforeEach(({ context }) => context.route(/google/, (anfrage) => anfrage.abort()));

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
  await page.getByRole("button", { name: "Eintragen", exact: true }).click();
  await page.getByLabel("Vorname").fill("Anna");
  await page.getByLabel("Ja", { exact: true }).check();
  await expect(page.getByLabel("Wie hieß Anna danach?")).toBeInViewport({ ratio: 1 });
  await expect(weiter).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Eintragen", exact: true })).toBeInViewport({ ratio: 1 });
  await page.getByLabel("Vorname").press("Enter");
  await expect(page.getByText("Mutter und Vater stehen schon da.")).toBeVisible();
  await expect(weiter).toBeInViewport({ ratio: 1 });
  await weiter.click();
  await weiter.click();
  await expect(page.getByRole("heading", { level: 2, name: "Wer sind deine Großeltern?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fertig" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Eintragen", exact: true })).toBeInViewport({ ratio: 1 });
  await pruefeLesbarkeit(page);
  // Der rote Hinweis ist eine Zeile, der Knopf darin sagt vorgelesen alles.
  await expect(page.getByRole("button", { name: "In Google Drive sichern" }).filter({ visible: true })).toHaveText("Sichern");
});

test("Niedriges Fenster: Der Baum beginnt ganz sichtbar, nichts liegt über den Kästchen", async ({ page }) => {
  await beispiel(page);
  await page.goto("./#/baum/p_friedrich");
  const flaeche = (await page.getByRole("group", { name: /^Stammbaum, mit der Maus/ }).boundingBox())!;
  const zoom = (await page.getByRole("button", { name: "Verkleinern" }).boundingBox())!;
  const kaesten = await page.locator("[data-person]").evaluateAll((alle) => alle.map((k) => k.getBoundingClientRect().toJSON() as DOMRect));
  expect(kaesten.length).toBeGreaterThan(5);
  for (const k of kaesten) {
    expect(k.top).toBeGreaterThanOrEqual(flaeche.y);
    expect(k.bottom).toBeLessThanOrEqual(zoom.y + 1);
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
    await expect(page.getByRole("button", { name: "Fertig", exact: true })).toBeInViewport({ ratio: 1 });
  }
});
