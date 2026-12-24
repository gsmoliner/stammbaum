import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Schriftgröße, Klickflächen, seitliches Rollen und Barrierefreiheit der geöffneten Seite. */
export async function pruefeLesbarkeit(page: Page) {
  // Während des Einblendens wären Farben halb durchsichtig und der Kontrast zu gering.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  // Mindestschrift im Fließtext, „Kompakt“ hat 16 px; der Baum ist zoombar und daher ausgenommen.
  const zuKlein = await page.evaluate(() => {
    const mindestens = document.documentElement.dataset.groesse === "kompakt" ? 16 : 18;
    return [...document.querySelectorAll<HTMLElement>("main *, nav *, aside *")]
      .filter((el) => [...el.childNodes].some((k) => k.nodeType === 3 && k.textContent!.trim()))
      .filter((el) => !el.closest("svg"))
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < mindestens)
      .map((el) => el.textContent);
  });
  expect(zuKlein).toEqual([]);

  // Klickflächen; Links im Fließtext sind laut WCAG ausgenommen.
  const zuSchmal = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button:not([role=switch]), nav a, li a, input:not([aria-hidden]), select")]
      // Bei Auswahlpunkten ist die ganze Beschriftung anklickbar.
      .filter((el) => el.offsetParent && (el.closest("label") ?? el).offsetHeight < 44)
      .map((el) => el.outerHTML.slice(0, 120)),
  );
  expect(zuSchmal).toEqual([]);

  const ueberstand = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(ueberstand).toBeLessThanOrEqual(0);

  const pruefung = await new AxeBuilder({ page }).analyze();
  expect(pruefung.violations).toEqual([]);
}
