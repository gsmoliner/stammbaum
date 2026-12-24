import type { Umgebung } from "@/drive/abgleich";
import { DriveAblage } from "@/drive/ablage";
import { geradeAngemeldet, meldeAn, vergissZugang, zugang } from "@/drive/anmeldung";
import { eigeneEmail } from "@/drive/dateien";
import { sichereWennFaellig } from "@/drive/sicherung";
import { basis, verbindung } from "@/speicher/browser";

/** Verbindet den Abgleich mit Google. */
export const driveUmgebung: Umgebung = {
  meldeAn,
  angemeldet: () => !!zugang(),
  geradeAngemeldet,
  meldeAb: vergissZugang,
  email: eigeneEmail,
  ablage: (dateiId) => new DriveAblage(dateiId),
  merke: verbindung.speichere,
  basis,
  verbunden: (ablage, baum) => {
    const sichere = async () => {
      const ordner = await (ablage as DriveAblage).ordner();
      if (ordner) await sichereWennFaellig(ordner, baum);
    };
    // Ein Fehler hier ist nicht dringend: Beim nächsten Verbinden wird es wieder versucht, „Daten“ zeigt den Stand.
    sichere().catch(() => {});
  },
};
