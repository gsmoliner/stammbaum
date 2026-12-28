import { expect, test } from "@playwright/test";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Ringe: † für Verwitwete, beim Darüberfahren steht, seit wann und bis wann", async ({ page }, info) => {
  await page.goto("./#/baum/p_friedrich?gross=1");
  const frueher = page.getByRole("button", { name: /^Partnerschaft von .*Gertrude/ });
  const jetzt = page.getByRole("button", { name: /^Partnerschaft von .*Ingrid/ });
  await expect(frueher.locator("[data-verwitwet]")).toHaveCount(1);
  await expect(jetzt).toBeVisible();
  await expect(jetzt.locator("[data-verwitwet]")).toHaveCount(0);
  const schild = page.locator("[data-slot=tooltip-content]");
  if (info.project.name === "pc") {
    await frueher.hover();
    await expect(schild).toContainText("Verheiratet seit 26. September 1959, Neustadt an der Probe, bis zum Tod von Gertrude am 22. Oktober 1963");
    await expect(schild).toContainText("Klicken zum Ändern");
    
    await jetzt.hover();
    await expect(schild).toContainText("Verheiratet seit 5. Juni 1965, Neustadt an der Probe");
    await expect(schild).not.toContainText("Tod");
  }
  // Der Klick öffnet weiter das Fenster, das Schild verschwindet.
  await frueher.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(schild).toHaveCount(0);
});

test("Ringe auf der Personenseite: dasselbe Zeichen und Schild", async ({ page }, info) => {
  await page.goto("./#/person/p_helga");
  const ringe = page.getByRole("button", { name: /^Partnerschaft mit Walter/ });
  await expect(ringe).toBeVisible();
  if (info.project.name !== "pc") return;
  await ringe.hover();
  await expect(page.locator("[data-slot=tooltip-content]")).toContainText("bis zum Tod von Walter am 13. Juni 2008");
  
});
