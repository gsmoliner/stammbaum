import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("Startseite lädt ohne fremde Server und ist gut lesbar", async ({ page }) => {
  const fremd: string[] = [];
  page.on("request", (anfrage) => {
    const url = new URL(anfrage.url());
    if (url.protocol.startsWith("http") && url.hostname !== "localhost") fremd.push(anfrage.url());
  });

  await page.goto("./");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const schrift = await page.evaluate(() => getComputedStyle(document.body).fontSize);
  expect(schrift).toBe("18px");

  const pruefung = await new AxeBuilder({ page }).analyze();
  expect(pruefung.violations).toEqual([]);
  expect(fremd).toEqual([]);
});
