import { expect, test } from "@playwright/test";
import { oeffneAbschnitt } from "./abschnitt";
import { pruefeLesbarkeit } from "./lesbarkeit";

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("beispiel", "1")));

test("Scheidung über die Ringe: drei Klicks, auch ohne Datum", async ({ page, isMobile }) => {
  await page.goto("./#/baum/p_friedrich");
  // Die Handy-Ansicht „Familie“ hat keine Ringe, dort ist es die Heiratszeile.
  if (isMobile) await page.getByRole("button", { name: /^geheiratet 5\. Juni 1965/ }).click();
  else await page.getByRole("button", { name: "Friedrich Muster und Ingrid Muster: verheiratet" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Verheiratet", exact: true })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Geschieden" }).click();
  await pruefeLesbarkeit(page);
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Als geschieden eingetragen").filter({ visible: true }).first()).toBeVisible();
  if (isMobile) await expect(page.getByRole("button", { name: /geheiratet 5\. Juni 1965.*geschieden/ })).toBeVisible();
  else await expect(page.getByRole("button", { name: "Friedrich Muster und Ingrid Muster: geschieden" })).toBeVisible();
  // Es gilt für beide.
  await page.goto("./#/person/p_ingrid");
  await expect(page.getByText("Früher verheiratet mit")).toBeVisible();
});

test("Ringe auf der Personenseite und im ganzen Stammbaum; Heirat entfernen fragt nach", async ({ page }) => {
  await page.goto("./#/person/p_walter");
  await page.getByRole("button", { name: /^Partnerschaft mit Helga .* ändern$/ }).click();
  const dialog = page.getByRole("dialog");
  // Leere Felder sind keine gelöschte Heirat.
  await dialog.getByLabel("Datum der Hochzeit").fill("");
  await dialog.getByLabel("Ort der Hochzeit").fill("");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("button", { name: "geheiratet", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "geheiratet", exact: true }).click();
  await dialog.getByRole("button", { name: "Nicht verheiratet" }).click();
  const frage = page.getByRole("alertdialog", { name: "Hochzeit entfernen?" });
  await pruefeLesbarkeit(page);
  await frage.getByRole("button", { name: "Abbrechen" }).click();
  await expect(dialog.getByRole("button", { name: "Verheiratet", exact: true })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Nicht verheiratet" }).click();
  await frage.getByRole("button", { name: "Entfernen" }).click();
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByText("Hochzeit entfernt").filter({ visible: true }).first()).toBeVisible();
  await page.goto("./#/baum/alle");
  await page.getByRole("button", { name: /Walter .*: nicht verheiratet/ }).press("Enter");
  await expect(dialog.getByRole("button", { name: "Nicht verheiratet" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("button", { name: "Geschieden" })).toBeVisible();
});

test("Kopf der Personenseite: alle Partner, auch der dritte und vierte", async ({ page, isMobile }) => {
  await page.goto("./#/person/p_friedrich");
  const dialog = page.getByRole("dialog");
  for (const name of ["Emma", "Vera"]) {
    await page.getByRole("button", { name: "Weiterer Partner", exact: true }).click();
    await dialog.getByLabel("Vorname").fill(name);
    await dialog.getByLabel("Nachname").fill("Beispiel");
    await dialog.getByRole("button", { name: "Hinzufügen", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  const weg = page.getByRole("list", { name: "Lebensweg" });
  await expect(weg.getByRole("button", { name: /^Partnerschaft mit/ })).toHaveCount(4);
  await pruefeLesbarkeit(page);
  if (!isMobile) {
    const oben = await weg.getByRole("listitem").evaluateAll((alle) => alle.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(oben).size, "alles in einer Zeile").toBe(1);
  }
  await weg.getByRole("button", { name: "Partnerschaft mit Vera Beispiel ändern" }).click();
  await expect(dialog.getByRole("heading", { name: /Vera Beispiel/ })).toBeVisible();
});

test("„Leben“ hat für jede Partnerschaft Felder, auch für den anderen gültig", async ({ page }) => {
  await page.goto("./#/person/p_friedrich/bearbeiten?abschnitt=leben");
  const [gertrude, ingrid] = ["Gertrude", "Ingrid"].map((n) => page.getByRole("group", { name: `Partnerschaft mit ${n} Muster`, exact: true }));
  await expect(gertrude!.getByLabel("Datum der Hochzeit")).toHaveValue("26.9.1959");
  await expect(ingrid!.getByText("Gilt auch für Ingrid Muster.")).toBeVisible();
  await pruefeLesbarkeit(page);
  await ingrid!.getByRole("button", { name: "Geschieden" }).click();
  await ingrid!.getByLabel("Datum der Scheidung").fill("1999");
  await page.getByRole("button", { name: "Speichern und weiter" }).click();
  // Gespeichert und im nächsten Abschnitt gleich zu sehen; dort geändert, stimmt auch „Leben“.
  const familie = page.getByRole("region", { name: "Familie", exact: true });
  await pruefeLesbarkeit(page);
  await familie.getByRole("button", { name: /geschieden 1999/ }).click();
  await page.getByRole("dialog").getByLabel("Datum der Scheidung").fill("2001");
  await page.getByRole("dialog").getByRole("button", { name: "Speichern" }).click();
  await oeffneAbschnitt(page, "Leben");
  await expect(ingrid!.getByLabel("Datum der Scheidung")).toHaveValue("2001");
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await page.goto("./#/person/p_ingrid/bearbeiten?abschnitt=leben");
  await expect(page.getByRole("group", { name: "Partnerschaft mit Friedrich Muster", exact: true }).getByLabel("Datum der Scheidung")).toHaveValue("2001");
});

test("„Falsch zugeordnet?“ fragt zuerst, ob eine Scheidung gemeint ist", async ({ page }) => {
  await page.goto("./#/person/p_walter/bearbeiten?abschnitt=familie");
  await page.getByRole("button", { name: /^Falsch zugeordnet\? Walter/ }).click();
  await page.getByRole("button", { name: /^Verknüpfung mit Helga/ }).click();
  await page.getByRole("button", { name: "Als geschieden eintragen" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Geschieden" })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("region", { name: "Familie", exact: true }).getByRole("button", { name: /geschieden/ })).toBeVisible();
});

test("„Tod“ ohne Angaben bleibt stehen und lässt sich entfernen", async ({ page }) => {
  await page.goto("./#/person/p_monika/bearbeiten?abschnitt=leben");
  await page.getByRole("button", { name: "Tod", exact: true }).click();
  await expect(page.getByText("gilt die Person als verstorben")).toBeVisible();
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByText("Gestorben", { exact: true })).toBeVisible();
  await page.goto("./#/person/p_monika/bearbeiten?abschnitt=leben");
  await page.getByRole("button", { name: "Tod entfernen" }).click();
  await page.getByRole("button", { name: "Speichern und schließen" }).click();
  await expect(page.getByText("Gestorben", { exact: true })).toHaveCount(0);
});

test("Ein Klick neben das Fenster wirft Eingaben nicht weg", async ({ page }) => {
  await page.goto("./#/person/p_monika");
  await page.getByRole("button", { name: "Partner/in", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Vorname").fill("Emil");
  await page.mouse.click(5, 5);
  await expect(page.getByRole("dialog").getByLabel("Vorname")).toHaveValue("Emil");
  // Esc fragt nach, statt gleich zu schließen.
  await page.keyboard.press("Escape");
  await page.getByRole("alertdialog", { name: "Eingaben verwerfen?" }).getByRole("button", { name: "Verwerfen" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Geführter Anfang: Angefangenes wird auch über „Zurück“ und die Schritte eingetragen", async ({ page }) => {
  await page.goto("./#/anfang/geschwister");
  await page.getByLabel("Vorname").fill("Emil");
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(page.getByText(/^Emil Muster hinzugefügt/).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Schritte" }).locator("[aria-current=step]")).toContainText("Eltern");
});

test("Frühere Partnerschaft zuerst; Kinder lassen sich zuklappen, das Gerät merkt es sich", async ({ page }) => {
  await page.goto("./#/person/p_friedrich");
  const familie = page.getByRole("main");
  const kinder = familie.getByRole("button", { name: /^2 Kinder von .*Ingrid/ }).filter({ visible: true });
  const monika = familie.getByRole("link", { name: /^Monika Muster/ }).filter({ visible: true });
  const oben = async (name: RegExp) => (await familie.getByRole("button", { name }).filter({ visible: true }).first().boundingBox())!.y;
  await expect(monika).toHaveCount(1);
  expect(await oben(/^geheiratet 26\. September 1959/)).toBeLessThan(await oben(/^geheiratet 5\. Juni 1965/));
  await kinder.click();
  await expect(monika).toHaveCount(0);
  await expect(kinder).toHaveAttribute("aria-expanded", "false");
  await pruefeLesbarkeit(page);
  await page.reload();
  await expect(kinder).toHaveAttribute("aria-expanded", "false");
  // Auf dem Ausdruck stehen alle.
  await page.emulateMedia({ media: "print" });
  await expect(monika).toHaveCount(1);
  await page.emulateMedia({ media: "screen" });
  await kinder.click();
  await expect(monika).toHaveCount(1);
});
