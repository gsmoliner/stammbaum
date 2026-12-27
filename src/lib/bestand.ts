import { schalteOfflineAus, offlineMoeglich } from "@/lib/offline";
import { vergissAngesehen } from "@/lib/angesehen";
import { vergissAnfangshilfe } from "@/lib/ersteschritte";
import { vergissNutzung } from "@/lib/nutzung";
import { vergissZugang } from "@/drive/anmeldung";
import { andererBestand, andererStammbaum, entferneVomGeraet, waehleBestand, type Bestand } from "@/speicher/browser";

/** Lädt die Seite neu und zeigt dann den gewählten Stammbaum. */
export function oeffneBestand(neu: Bestand) {
  waehleBestand(neu);
  // Der Weg durch die Seiten gehört zum anderen Stammbaum.
  sessionStorage.removeItem("weg");
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#/`);
  window.location.reload();
}

/** `false`, wenn noch etwas nicht in Google Drive liegt; dann ist nichts gelöscht. */
export async function entferne(): Promise<boolean> {
  const anderer = await andererStammbaum();
  if (!(await entferneVomGeraet())) return false;
  vergissAngesehen();
  if (!anderer) {
    vergissZugang();
    vergissNutzung();
    vergissAnfangshilfe();
    if (offlineMoeglich()) await schalteOfflineAus().catch(() => {});
  }
  oeffneBestand(anderer ? andererBestand : "eigen");
  return true;
}
