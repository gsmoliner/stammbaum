import { expect, test, type Page } from "@playwright/test";
import funde from "../fixtures/funde-muster.json" with { type: "json" };
import { FalschesGoogle } from "./google";
import { pruefeLesbarkeit } from "./lesbarkeit";

interface Baum { personen: Record<string, { id: string; vorname: string; nachname: string }> }

async function beginne(page: Page, google: FalschesGoogle) {
  await page.goto("./");
  await page.getByRole("button", { name: "Mit Google anmelden" }).click();
  await page.getByRole("button", { name: "Aus WinAhnen einlesen" }).click();
  await page.getByLabel("Datei").setInputFiles("tests/fixtures/familie-muster.ged");
  await page.getByRole("button", { name: "31 Personen übernehmen" }).click();
  await expect.poll(() => google.finde("stammbaum.json").length).toBe(1);
  await page.goto("./#/funde");
  await page.getByLabel("Datei mit den Funden").setInputFiles({ name: "funde.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(funde)) });
  await expect(page.getByText(/^Eingelesen: /)).toBeVisible();
  const personen = () => Object.values((JSON.parse(google.finde("stammbaum.json")[0]!.inhalt) as Baum).personen);
  return { personen, johann: personen().find((p) => p.vorname === "Johann" && p.nachname === "Muster")!.id };
}

test("Vorschläge stehen dort, wo die Eltern fehlen: im Baum, in der Familie und auf der Personenseite", async ({ page, context }, info) => {
  test.setTimeout(90_000);
  const google = new FalschesGoogle();
  await google.richteEin(context);
  const { personen, johann } = await beginne(page, google);
  const namen = () => personen().map((p) => `${p.vorname} ${p.nachname}`);
  // Am PC steht der Vorschlag auch in den Details neben dem Baum.
  const vater = page.getByRole("button", { name: /^Möglicher Vater von Johann Muster: ?Lorenz Muster/ }).first();
  const mutter = page.getByRole("button", { name: /^Mögliche Mutter von Johann Muster: ?Agnes Vorlage/ }).first();
  const fenster = page.getByRole("dialog");

  // Nach dem Neuladen kommen die Vorschläge von selbst wieder.
  await page.goto(`./#/person/${johann}`);
  await page.reload();
  await expect(vater).toBeVisible({ timeout: 15_000 });
  await expect(mutter).toBeVisible();
  // Selbst eintragen geht daneben weiterhin.
  await expect(page.getByRole("button", { name: "Vater", exact: true })).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.screenshot({ path: info.outputPath("person.png") });

  // Der große Baum, am Handy im Vollbild.
  await page.goto(`./#/baum/${johann}?gross=1`);
  await expect(vater).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.screenshot({ path: info.outputPath("baum.png") });
  // Nichts davon steht schon im Stammbaum.
  expect(namen()).toHaveLength(31);
  // Mit der Tastatur, denn am Handy kann das Feld halb unter dem Rand liegen.
  await vater.focus();
  await page.keyboard.press("Enter");
  await expect(fenster.getByRole("heading", { name: "Lorenz Muster" })).toBeVisible();
  await expect(fenster.getByText("Dahinter wartet noch 1 möglicher Vorfahre.")).toBeVisible();
  await expect(fenster.getByRole("link", { name: /Taufbuch Beispielbach/ })).toBeVisible();
  await expect(fenster.getByText("Taufdatum des Sohnes stimmt auf den Tag")).toBeVisible();
  await pruefeLesbarkeit(page);
  await page.screenshot({ path: info.outputPath("fenster.png") });
  if (process.env.BILDER) await page.screenshot({ path: `${process.env.BILDER}/${info.project.name}-4-vorschlag.png` });
  // Ohne Rollen zu sehen, auch wenn darunter noch viel steht.
  await expect(fenster.getByRole("button", { name: "Übernehmen" })).toBeInViewport({ ratio: 1 });
  await fenster.getByRole("button", { name: "Andere Person eintragen" }).click();
  await expect(fenster.getByLabel("Vorname")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(fenster).toBeHidden();

  await vater.focus();
  await page.keyboard.press("Enter");
  await fenster.getByRole("button", { name: "Übernehmen" }).click();
  await expect(fenster).toBeHidden();
  await expect.poll(namen).toContain("Lorenz Muster");
  // Jetzt ist sein Vater an der Reihe, gleich darüber.
  const grossvater = page.getByRole("button", { name: /^Möglicher Vater von Lorenz Muster: ?Matthias Muster.*unsicher · Prüfen$/ }).first();
  await expect(grossvater).toBeVisible();
  await expect(mutter).toBeVisible();
  await page.screenshot({ path: info.outputPath("baum-danach.png") });

  // Rückgängig: Der Vorschlag steht wieder da, das Fenster geht nicht von selbst auf.
  await page.goto(`./#/person/${johann}`);
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(vater).toBeVisible();
  await expect(fenster).toBeHidden();

  // „Später“ und „Verwerfen“ machen die Stelle frei; in der Liste bleibt beides.
  await page.goto(`./#/baum/${johann}`);
  await expect(mutter).toBeVisible();
  await mutter.focus();
  await page.keyboard.press("Enter");
  await fenster.getByRole("button", { name: "Später" }).click();
  await expect(page.getByRole("button", { name: /^Mutter hinzufügen/ }).first()).toBeVisible();
  await vater.focus();
  await page.keyboard.press("Enter");
  // Ohne Netz bleibt alles, wie es war.
  google.netz = false;
  await fenster.getByRole("button", { name: "Verwerfen" }).click();
  await expect(fenster.getByRole("alert")).toContainText("Es hat sich nichts geändert", { timeout: 30_000 });
  google.netz = true;
  await fenster.getByRole("button", { name: "Verwerfen" }).click();
  await expect(fenster).toBeHidden();
  await expect(vater).toHaveCount(0);
  await page.goto("./#/funde");
  await page.getByRole("link", { name: /Johann Muster/ }).click();
  await expect(page.getByText(/Agnes Vorlage.*Später/)).toBeVisible();
  await expect(page.getByText(/Lorenz Muster.*Verworfen/)).toBeVisible();
});
