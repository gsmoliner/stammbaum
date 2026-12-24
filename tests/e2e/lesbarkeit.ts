import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Schriftgröße, Klickflächen, seitliches Rollen und Barrierefreiheit der geöffneten Seite. */
export async function pruefeLesbarkeit(page: Page) {
  // Während des Einblendens wären Farben halb durchsichtig und der Kontrast zu gering.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  // Solange die eigene Schrift noch lädt, hält axe Text für Bildzeichen und meldet fehlende Beschriftungen.
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // Mindestschrift im Fließtext, kleinere Stufen haben 16 bis 17 px; der Baum ist zoombar und daher ausgenommen.
  const zuKlein = await page.evaluate(() => {
    const stufen: Record<string, number> = { kompakt: 16, klein: 16.5, mittel: 17 };
    // Der Browser rundet Bruchteile.
    const mindestens = (stufen[document.documentElement.dataset.groesse ?? ""] ?? 18) - 0.01;
    return [...document.querySelectorAll<HTMLElement>("main *, nav *, aside *")]
      .filter((el) => [...el.childNodes].some((k) => k.nodeType === 3 && k.textContent!.trim()))
      .filter((el) => !el.closest("svg"))
      // Was nur auf dem Papier erscheint, hat Druckgrößen.
      .filter((el) => el.checkVisibility())
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < mindestens)
      .map((el) => el.textContent);
  });
  expect(zuKlein).toEqual([]);

  // Klickflächen; Links im Fließtext sind laut WCAG ausgenommen.
  const zuSchmal = await page.evaluate(() => {
    // Das Menü am PC rückt für die Maus enger zusammen, siehe Rahmen.tsx.
    const maus = matchMedia("(pointer: fine)").matches;
    return [...document.querySelectorAll<HTMLElement>("button:not([role=switch]), nav a, li a, input:not([aria-hidden]), select")]
      // Bei Auswahlpunkten ist die ganze Beschriftung anklickbar.
      .filter((el) => el.offsetParent && (el.closest("label") ?? el).offsetHeight < (maus && el.closest("aside nav") ? 32 : 44))
      .map((el) => el.outerHTML.slice(0, 120));
  });
  expect(zuSchmal).toEqual([]);

  const ueberstand = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(ueberstand).toBeLessThanOrEqual(0);

  const pruefung = await new AxeBuilder({ page }).analyze();
  expect(pruefung.violations).toEqual([]);
}
