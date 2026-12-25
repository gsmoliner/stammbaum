import type { Umgebung } from "@/drive/abgleich";
import { DriveAblage } from "@/drive/ablage";
import { geradeAngemeldet, meldeAn, vergissZugang, zugang } from "@/drive/anmeldung";
import { eigeneEmail } from "@/drive/dateien";
import { sichere, sichereWennFaellig } from "@/drive/sicherung";
import { ladeAlsDatei } from "@/lib/ausgabe";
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
  sichere: async (ablage, baum, woher) => {
    const ordner = await (ablage as DriveAblage).ordner();
    if (ordner) await sichere(ordner, baum, woher);
    // Im Ordner eines anderen darf die App nichts anlegen, dann eben hier am Gerät.
    else ladeAlsDatei(baum);
  },
  verbunden: (ablage, baum) => {
    const sichere = async () => {
      const ordner = await (ablage as DriveAblage).ordner();
      if (ordner) await sichereWennFaellig(ordner, baum);
    };
    // Ein Fehler hier ist nicht dringend: Beim nächsten Verbinden wird es wieder versucht, „Einstellungen“ zeigt den Stand.
    sichere().catch(() => {});
  },
};
