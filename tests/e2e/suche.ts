import type { Locator, Page } from "@playwright/test";

/** Suchfeld der Startseite; am Handy steht es nur oben in der Kopfzeile. */
export async function suchfeld(page: Page): Promise<Locator> {
  const knopf = page.getByRole("button", { name: "Person suchen", exact: true });
  const feld = page.getByRole("main").getByRole("combobox");
  await knopf.or(feld).filter({ visible: true }).first().waitFor();
  if (await feld.filter({ visible: true }).count()) return feld;
  await knopf.click();
  return page.getByRole("dialog").getByRole("combobox");
}
