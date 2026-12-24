import { expect, test, type Page } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });
test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

const BILD = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const fotos = (page: Page) => page.getByRole("region", { name: "Fotos" }).or(page.locator("section").filter({ has: page.getByRole("heading", { name: "Fotos", exact: true }) })).first();

/** Merkt sich jede Kamera, die die Seite einschaltet, und lässt sich einen Fehler vorgeben. */
const beobachteKamera = (page: Page, fehler?: string) =>
  page.addInitScript((name) => {
    const spuren: MediaStreamTrack[] = [];
    Object.assign(window, { spuren });
    const echt = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (wunsch) => {
      if (name) throw new DOMException("", name);
      const strom = await echt(wunsch);
      spuren.push(...strom.getTracks());
      return strom;
    };
  }, fehler);
const kameras = (page: Page) => page.evaluate(() => (window as unknown as { spuren: MediaStreamTrack[] }).spuren.map((s) => `${s.kind} ${s.readyState}`));

test("Handy und Tablet: „Foto aufnehmen“ öffnet die Kamera des Geräts", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.goto("./#/person/p_monika");
  const feld = page.getByLabel("Foto aufnehmen", { exact: true });
  await expect(feld).toHaveAttribute("capture", "environment");
  await feld.setInputFiles({ name: "image.jpg", mimeType: "image/png", buffer: BILD });
  await expect(fotos(page).getByRole("button", { name: /ansehen$/ })).toHaveCount(1);
  await page.getByLabel("Foto aufnehmen für Dokumente").setInputFiles({ name: "image.jpg", mimeType: "image/png", buffer: BILD });
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("Computer: aufnehmen, noch einmal, übernehmen; danach ist die Kamera aus", async ({ page, isMobile }) => {
  test.skip(isMobile);
  await beobachteKamera(page);
  await page.goto("./#/person/p_monika");
  const oeffne = page.getByRole("button", { name: "Foto aufnehmen", exact: true });
  const dialog = page.getByRole("dialog", { name: "Foto aufnehmen" });
  await oeffne.click();
  await dialog.getByRole("button", { name: "Auslösen" }).click();
  await expect(dialog.getByRole("img", { name: "Aufgenommenes Foto" })).toBeVisible();
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Noch einmal" }).click();
  await expect(dialog.getByLabel("Bild der Kamera")).toBeVisible();
  await dialog.getByRole("button", { name: "Auslösen" }).click();
  expect(await kameras(page)).toEqual(["video live"]);
  await dialog.getByRole("button", { name: "Übernehmen" }).click();
  await expect(dialog).toBeHidden();
  expect(await kameras(page)).toEqual(["video ended"]);
  await expect(fotos(page).getByRole("button", { name: /ansehen$/ })).toHaveCount(1);
  // Ein echtes Bild in voller Größe, kein leeres.
  expect(await fotos(page).locator("img").evaluate((b: HTMLImageElement) => b.naturalWidth)).toBeGreaterThan(300);

  await page.getByRole("button", { name: "Foto aufnehmen für Dokumente" }).click();
  await expect(dialog.getByRole("button", { name: "Auslösen" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await kameras(page)).toEqual(["video ended", "video ended"]);
});

for (const [name, text] of [["NotFoundError", /keine Kamera gefunden/], ["NotAllowedError", /darf die Kamera nicht benutzen/], ["NotReadableError", /von einem anderen Programm benutzt/]] as const) {
  test(`Computer: ${name} wird verständlich gemeldet`, async ({ page, isMobile }) => {
    test.skip(isMobile);
    await beobachteKamera(page, name);
    await page.goto("./#/person/p_monika");
    await page.getByRole("button", { name: "Foto aufnehmen", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Foto aufnehmen" });
    await expect(dialog.getByRole("alert")).toHaveText(text);
    await expect(dialog.getByRole("button", { name: "Auslösen" })).toHaveCount(0);
    await pruefeLesbarkeit(page);
    await dialog.getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog).toBeHidden();
  });
}
