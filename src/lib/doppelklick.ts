/** Was sich beim zweiten Klick wieder zurücknimmt oder zweimal geschieht. Pfeile zum Blättern und Vergrößern fehlen: Dort klickt man absichtlich schnell. */
const EINMAL = "a[href], summary, [aria-expanded], [aria-pressed], [role=switch], [data-einmal]";
const BEDIENBAR = `button, ${EINMAL}`;
const FELD = "input, select, textarea, label";

/**
 * Wer aus Windows den Doppelklick gewohnt ist, ginge sonst zwei Seiten zurück, klappte Geöffnetes gleich wieder zu oder
 * träfe mit dem zweiten Klick, was nach dem ersten an derselben Stelle steht.
 */
export function zaehleDoppelklickEinmal() {
  let erstes: Element | null = null;
  document.addEventListener(
    "click",
    (e) => {
      if (!(e.target instanceof Element) || e.target.closest(FELD)) return;
      const teil = e.target.closest(BEDIENBAR);
      // Ab dem zweiten Klick zählt der Browser hoch, so schnell, wie es am Computer eingestellt ist. Tastatur und Skripte melden 0.
      if (e.detail < 2) {
        erstes = teil;
        return;
      }
      if (!teil || (teil === erstes && !teil.matches(EINMAL))) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
}
