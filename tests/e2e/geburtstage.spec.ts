import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("beispiel", "1"));
  await page.clock.setFixedTime(new Date("2026-12-26T10:00:00+01:00"));
});

test("Geburtstagskalender: auswählen, Kalenderdatei laden, zwölf Blätter drucken", async ({ page, isMobile }) => {
  await page.goto("./#/mehr");
  await page.getByRole("main").getByRole("link", { name: "Geburtstagskalender" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Geburtstagskalender" })).toBeVisible();
  await page.getByRole("button", { name: "Exportieren und drucken" }).click();
  // Die Auswahl steht über dem Kalender und gilt auch hier.
  await page.getByRole("button", { name: "Wer kommt hinein" }).click();
  await page.getByLabel("Auswahl").selectOption("Alle Lebenden");
  await page.getByRole("switch", { name: "Auch Hochzeitstage" }).click();
  await pruefeLesbarkeit(page);
  await page.keyboard.press("Escape");
  const peter = page.getByRole("checkbox", { name: /Peter Muster/ });
  await expect(peter).toBeChecked();
  await expect(page.getByText("28. Peter Muster · wird 67")).toBeVisible();
  const stand = page.getByRole("status").filter({ hasText: "ausgewählt" });
  const zahl = async () => parseInt((await stand.textContent())!);
  const vorher = await zahl();
  await peter.uncheck();
  await expect.poll(zahl).toBe(vorher - 1);
  await page.getByLabel("Am Vortag um 9 Uhr erinnern").check();
  await page.getByText("Bei 3 Personen fehlt der genaue Geburtstag").click();
  await expect(page.getByRole("main").getByRole("link", { name: "Helga Beispiel" })).toBeVisible();
  await pruefeLesbarkeit(page);

  const [laden] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Kalenderdatei herunterladen" }).click()]);
  expect(laden.suggestedFilename()).toBe("geburtstage.ics");
  const datei = readFileSync(await laden.path(), "utf8");
  expect(datei).toContain("SUMMARY:Hochzeitstag Friedrich und Ingrid Muster (1965)");
  expect(datei).toContain("BEGIN:VALARM");
  expect(datei).not.toContain("Peter Muster");

  if (!isMobile) {
    const text = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
    const seiten = [...text.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
    expect(seiten).toHaveLength(12);
    for (const [, b, h] of seiten) expect(Number(b)).toBeGreaterThan(Number(h));
  }
  await page.getByLabel("Aufteilung").selectOption("Ganzes Jahr auf einen Blick");
  if (!isMobile) expect((await page.pdf({ preferCSSPageSize: true })).toString("latin1").match(/\/MediaBox/g)).toHaveLength(1);
  await page.getByRole("button", { name: "Alle abwählen" }).click();
  await expect(page.getByRole("button", { name: "Drucken oder als PDF" })).toBeDisabled();
});

test("Geburtstagskalender ansehen: am PC Monate blättern, am Handy der nächste zuerst", async ({ page, isMobile }) => {
  await page.goto("./#/geburtstage");
  const main = page.getByRole("main");
  if (isMobile) {
    const erster = main.getByRole("listitem").first();
    await expect(erster).toContainText("Thomas Muster");
    await expect(erster).toContainText("wird 58 · in 12 Tagen");
    await expect(erster).toContainText("Donnerstag, 7. Jänner");
  } else {
    await expect(page.getByRole("heading", { name: "Dezember 2026" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Heute" })).toBeDisabled();
    await expect(main.locator("td[aria-current=date]")).toHaveText("26");
    await page.getByRole("button", { name: "Nächster Monat" }).click();
    await expect(page.getByRole("table", { name: "Jänner 2027" }).getByRole("link", { name: "Thomas Muster wird 58" })).toBeVisible();
  }
  await pruefeLesbarkeit(page);
  await main.getByRole("link", { name: /Thomas Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Thomas Muster" })).toBeVisible();
  await page.goBack();
  if (!isMobile) await expect(page.getByRole("heading", { name: "Jänner 2027" })).toBeVisible();

  // Wer abgewählt ist, fehlt auch hier.
  await page.getByRole("button", { name: "Exportieren und drucken" }).click();
  await page.getByRole("checkbox", { name: /Thomas Muster/ }).uncheck();
  await page.getByRole("button", { name: "Zum Kalender" }).click();
  await expect(page.getByText("1 abgewählt")).toBeVisible();
  await expect(main.getByRole("link", { name: /Thomas Muster/ })).toHaveCount(0);
});

test("Geburtstagskalender: Jahr auf einen Blick, von dort zum Monat und zur Person", async ({ page, isMobile }) => {
  await page.goto("./#/geburtstage");
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Jahr", exact: true }).click();
  await expect(page.getByRole("heading", { level: 2, name: "2026" })).toBeVisible();
  await expect(main.getByRole("region", { name: "Dezember" })).toHaveAttribute("aria-current", "date");
  await page.getByRole("button", { name: "Nächstes Jahr" }).click();
  await expect(main.getByRole("region", { name: "Dezember" })).not.toHaveAttribute("aria-current");
  await expect(main.getByRole("region", { name: "Jänner" }).getByRole("link")).toHaveText(["7.Thomas Muster (58)"]);
  await pruefeLesbarkeit(page);
  await main.getByRole("link", { name: /Peter Muster/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Peter Muster" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 2, name: "2027" })).toBeVisible();
  if (isMobile) {
    await main.getByRole("button", { name: "Als Nächstes" }).click();
    await expect(main.getByRole("listitem").first()).toContainText("Thomas Muster");
  } else {
    await main.getByRole("button", { name: "Juni" }).click();
    await expect(page.getByRole("table", { name: "Juni 2027" }).getByRole("link", { name: "Peter Muster wird 67" })).toBeVisible();
    await expect(main.getByRole("button", { name: "Monat", exact: true })).toHaveAttribute("aria-pressed", "true");
  }
});
