import { expect, test } from "@playwright/test";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

// In „Alle“ rückt das Bild weit; die nächste Person läge dort außerhalb.
for (const [ansicht, adresse, namen] of [["Verwandte", "./#/baum/p_friedrich?gross=1", ["Peter Muster", "Monika Muster", "Friedrich Muster"]], ["Alle", "./#/baum/alle", ["Friedrich Muster"]]] as const)
  test(`Handy, „${ansicht}“: Die angetippte Person bleibt über den Details zu sehen`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "Am PC stehen die Details neben dem Bild.");
    await page.goto(adresse);
    for (const name of namen) {
      const kasten = page.getByRole("button", { name: new RegExp(`^${name}`) }).first();
      await kasten.click();
      const details = page.getByRole("complementary", { name: new RegExp(`^Details zu .*${name}`) });
      await expect(details).toBeVisible();
      await expect.poll(async () => {
        const [k, d] = [(await kasten.boundingBox())!, (await details.boundingBox())!];
        return k.y >= 0 && k.y + k.height <= d.y;
      }).toBe(true);
      await details.getByRole("button", { name: "Details schließen" }).click();
    }
  });
