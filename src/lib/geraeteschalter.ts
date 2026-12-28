import { useSyncExternalStore } from "react";

/** Ein Ja oder Nein, das sich jedes Gerät merkt. */
export function erstelleSchalter(schluessel: string, vorgabe: boolean) {
  const zuhoerer = new Set<() => void>();
  const lies = (): boolean => {
    try {
      const wert = localStorage.getItem(schluessel);
      return wert === null ? vorgabe : wert === "an";
    } catch {
      return vorgabe;
    }
  };
  let an = lies();
  const schalte = () => {
    an = !an;
    try {
      localStorage.setItem(schluessel, an ? "an" : "aus");
    } catch {
      // Dann gilt es eben nur, bis das Fenster schließt.
    }
    zuhoerer.forEach((ruf) => ruf());
  };
  const beobachte = (ruf: () => void) => {
    zuhoerer.add(ruf);
    return () => void zuhoerer.delete(ruf);
  };
  return { schalte, useAn: () => useSyncExternalStore(beobachte, () => an) };
}

/** Ob am Handy über dem ganzen Stammbaum der kleine Überblick steht. */
export const { schalte: schalteUeberblick, useAn: useUeberblick } = erstelleSchalter("ueberblick", true);

/** Ob im ganzen Stammbaum und auf dem Poster jede Familie für sich steht. */
export const { schalte: schalteGetrennt, useAn: useGetrennt } = erstelleSchalter("familien-getrennt", false);

/** Ob in den Stammbäumen und auf dem Poster Partner übereinander stehen statt nebeneinander. */
export const { schalte: schalteUebereinander, useAn: useUebereinander } = erstelleSchalter("partner-uebereinander", false);

/** Ob am Computer unter der Kopfzeile die Zeichenerklärung steht. */
export const { schalte: schalteErklaerung, useAn: useErklaerung } = erstelleSchalter("zeichenerklaerung", false);

/** Ob die Suche bei FamilySearch auch die Namen von Eltern und Ehepartner mitschickt. Aus, weil dort sonst Einträge mit abgekürzten Namen wegfallen. */
export const { schalte: schalteMitVerwandten, useAn: useMitVerwandten } = erstelleSchalter("familysearch-verwandte", false);

/** Ob im Baum und in den Schaubildern zu sehen ist, wer Stief-, Adoptiv- oder Pflegeeltern hat. */
export const { schalte: schalteElternangaben, useAn: useElternangaben } = erstelleSchalter("elternangaben", true);

/** Ob in den Lebenslinien steht, was damals in der Welt geschah. */
export const { schalte: schalteWeltgeschichte, useAn: useWeltgeschichte } = erstelleSchalter("weltgeschichte", true);
