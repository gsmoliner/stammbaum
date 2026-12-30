import { expect, test } from "@playwright/test";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Hinter einem Fenster ist die Seite gesperrt, ohne dass der Stammbaum neu gerechnet wird", async ({ page }) => {
  await page.goto("./#/baum/alle");
  const kasten = page.locator("[data-person]").first();
  await expect(kasten).toBeVisible();
  await page.getByRole("button", { name: "Im Baum suchen" }).click();
  const fenster = page.getByRole("dialog", { name: "Im Baum suchen" });
  await expect(fenster).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("pointer-events", "none");
  // Vererbt sich beides nicht, bleiben die Kästchen unberührt.
  await expect(kasten).toHaveCSS("pointer-events", "auto");
  expect(await kasten.evaluate((e) => getComputedStyle(e).getPropertyValue("--removed-body-scroll-bar-size"))).toBe("");
  // Jede Stelle der Seite liegt unter dem dunklen Hintergrund oder dem Fenster.
  const frei = await page.evaluate(() => {
    const root = document.getElementById("root")!;
    let n = 0;
    for (let x = 5; x < innerWidth; x += 40) for (let y = 5; y < innerHeight; y += 40) if (root.contains(document.elementFromPoint(x, y))) n++;
    return n;
  });
  expect(frei).toBe(0);
  await page.keyboard.press("Escape");
  await expect(fenster).toBeHidden();
  await expect(page.locator("body")).not.toHaveCSS("pointer-events", "none");
});

test("Hinter einem Fenster rollt die Seite nicht mit", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_friedrich");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 200));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(200);
  // Ohne Klick, der die Seite selbst rollen könnte.
  await page.getByRole("button", { name: /^Partner\/in|^Weiterer Partner/ }).first().evaluate((k: HTMLElement) => k.click());
  await expect(page.getByRole("dialog")).toBeVisible();
  const vorher = await page.evaluate(() => scrollY);
  await page.mouse.move(8, 300);
  if (!isMobile) await page.mouse.wheel(0, 400);
  else await page.evaluate(() => document.querySelector("[data-slot=dialog-overlay]")!.dispatchEvent(new WheelEvent("wheel", { deltaY: 400, bubbles: true, cancelable: true })));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(vorher);
});

for (const ohne of [false, true]) {
  test(`Gesichter: gesucht wird ${ohne ? "ohne Hintergrund wie bisher in der Seite" : "im Hintergrund"}`, async ({ page }) => {
    if (ohne) await page.addInitScript(() => void Reflect.deleteProperty(window, "Worker"));
    let werker = 0;
    page.on("worker", () => werker++);
    const bild = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    await page.goto("./#/person/p_friedrich");
    await page.getByLabel("Foto hinzufügen").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: bild });
    await expect(page.getByRole("status").filter({ hasText: "Foto hinzugefügt" }).first()).toBeAttached();
    await page.evaluate(() => (location.hash = "#/faecher/p_friedrich?art=gesichter"));
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("gesichter-")).length), { timeout: 25_000 }).toBe(1);
    expect(werker).toBe(ohne ? 0 : 1);
  });
}

test("Gesichter: Bleibt der Hintergrund stumm, sucht nach einer Weile die Seite selbst", async ({ page }) => {
  // Meldet sich bereit und antwortet dann nie, wie nach dem Verlust des Grafikteils.
  await page.addInitScript(() => {
    class Stumm extends EventTarget {
      onmessage?: (e: { data: { art: string } }) => void;
      constructor() {
        super();
        setTimeout(() => this.onmessage?.({ data: { art: "bereit" } }), 50);
      }
      postMessage() { (window as unknown as { auftraege: number }).auftraege = ((window as unknown as { auftraege?: number }).auftraege ?? 0) + 1; }
      terminate() { (window as unknown as { beendet: boolean }).beendet = true; }
    }
    window.Worker = Stumm as unknown as typeof Worker;
  });
  await page.clock.install();
  const bild = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.goto("./#/person/p_friedrich");
  await page.getByLabel("Foto hinzufügen").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: bild });
  await expect(page.getByRole("status").filter({ hasText: "Foto hinzugefügt" }).first()).toBeAttached();
  await page.evaluate(() => (location.hash = "#/faecher/p_friedrich?art=gesichter"));
  await expect.poll(() => page.evaluate(() => (window as unknown as { auftraege?: number }).auftraege)).toBe(1);
  const gefunden = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("gesichter-")).length);
  expect(await gefunden()).toBe(0);
  await page.clock.fastForward(21_000);
  await expect.poll(gefunden, { timeout: 25_000 }).toBe(1);
  expect(await page.evaluate(() => (window as unknown as { beendet?: boolean }).beendet)).toBe(true);
});
