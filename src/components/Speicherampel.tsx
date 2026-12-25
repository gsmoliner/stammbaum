import { CloudAlert, CloudCheck, CloudOff, CloudUpload, type LucideIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Link, useLocation } from "react-router";
import { Button } from "@/components/ui/button";
import { angemeldet as istAngemeldet, beobachteZugang } from "@/drive/anmeldung";
import { useOnline } from "@/lib/online";
import { cn } from "@/lib/utils";
import { useStand } from "@/stand/kontext";

interface Ampel {
  farbe: "gruen" | "gelb" | "rot";
  titel: string;
  zusatz?: string;
  symbol?: LucideIcon;
  knopf?: { text: string; tu: () => void };
}

/** Was der Nutzer über das Speichern wissen muss: zuerst dieser Browser, dann Google Drive samt Fotos. */
function useAmpel(): Ampel | undefined {
  const { beispiel, gast, speicherstand, speichereNochmal, drive, fotos } = useStand();
  const { pathname } = useLocation();
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const online = useOnline();
  const angemeldet = useSyncExternalStore(beobachteZugang, istAngemeldet);
  if (beispiel || gast) return undefined;
  const nochmal = { text: "Jetzt sichern", tu: speichereNochmal };
  if (speicherstand === "fehler") return { farbe: "rot", titel: "Nicht gespeichert", zusatz: "Bitte lass das Fenster offen.", knopf: nochmal };
  if (speicherstand !== "gespeichert" || !drive || drive.stand === "speichert") return { farbe: "gelb", titel: "Wird gespeichert …" };
  if (drive.stand === "verbindet") return { farbe: "gelb", titel: "Verbinde mit Google …" };

  // Beim Verbinden kann eine neuere Fassung kommen; ein offenes Formular ginge dabei verloren.
  const imFormular = pathname.endsWith("/bearbeiten");
  const verbinde = (text: string) => (imFormular ? undefined : { text, tu: drive.verbinde });
  if (!drive.email) return { farbe: "rot", titel: "Nur in diesem Browser", zusatz: "Noch nicht in Google Drive gesichert.", knopf: verbinde("In Google Drive sichern") };

  const offen = [
    drive.offen && (drive.anzahl ? (drive.anzahl === 1 ? "1 Änderung" : `${drive.anzahl} Änderungen`) : "Änderungen"),
    offeneFotos > 0 && (offeneFotos === 1 ? "1 Datei" : `${offeneFotos} Dateien`),
  ].filter(Boolean).join(" und ");
  const wann = drive.gesichert && `Zuletzt ${zeigeZeit(drive.gesichert)}`;
  if (drive.stand === "gespeichert" && (offen || (angemeldet && online))) {
    return offen ? { farbe: "gelb", titel: "Wird hochgeladen …", zusatz: `${offen} noch offen` } : { farbe: "gruen", titel: "In Google Drive gesichert", zusatz: wann };
  }
  // Grün heißt: verbunden und alles gesichert. Darauf soll man sich verlassen können, ohne den Text zu lesen.
  const gesichert = { farbe: "gelb", titel: "Alles gesichert", symbol: CloudOff } as const;
  if (!online) {
    return offen
      ? { farbe: "rot", titel: "Noch nicht in Google Drive", zusatz: `${offen} offen, bisher nur auf diesem Gerät. Du bist ohne Internet, das Sichern geht danach weiter.` }
      : { ...gesichert, zusatz: "Du bist gerade ohne Internet. Neue Änderungen bleiben bis dahin auf diesem Gerät." };
  }
  if (drive.stand === "konflikt" && !drive.fehler) return { farbe: "gelb", titel: "Wird zusammengeführt …", zusatz: imFormular ? "Speichere zuerst dieses Formular." : undefined };
  const gestoert = drive.stand === "fehler" || drive.stand === "konflikt";
  const wieder = gestoert ? nochmal : verbinde(offen ? "Jetzt sichern" : "Wieder verbinden");
  if (!offen) {
    if (gestoert) return { ...gesichert, zusatz: "Google Drive antwortet gerade nicht wie erwartet.", knopf: { ...nochmal, text: "Noch einmal versuchen" } };
    return { ...gesichert, zusatz: `Für neue Änderungen bitte wieder verbinden.${imFormular ? " Speichere zuerst dieses Formular." : ""}`, knopf: wieder };
  }
  return {
    farbe: "rot",
    titel: "Noch nicht in Google Drive",
    zusatz: `${offen} offen, bisher nur auf diesem Gerät.${imFormular ? " Speichere zuerst dieses Formular." : ""}`,
    knopf: wieder,
  };
}

function zeigeZeit(zeit: string): string {
  const am = new Date(zeit);
  const uhr = am.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });
  return am.toDateString() === new Date().toDateString() ? `heute um ${uhr}` : `am ${am.toLocaleDateString("de-AT", { day: "numeric", month: "long" })} um ${uhr}`;
}

const SYMBOL = { gruen: CloudCheck, gelb: CloudUpload, rot: CloudAlert };
const FARBE = {
  gruen: "border-primary/40 bg-accent text-accent-foreground",
  gelb: "border-warten-rand bg-warten text-foreground",
  rot: "border-destructive bg-gefahr text-destructive",
};

/** Ganze Anzeige mit Knopf. `nurRot`: am Handy unter der Kopfzeile, wo für mehr kein Platz ist. */
export function Speicherampel({ nurRot, className }: { nurRot?: boolean; className?: string }) {
  const ampel = useAmpel();
  const { drive } = useStand();
  // Ohne Internet sagt das schon der Text darüber.
  const fehler = useOnline() ? drive?.fehler : undefined;
  if (!ampel || (nurRot && ampel.farbe !== "rot" && !fehler)) return null;
  const Symbol = ampel.symbol ?? SYMBOL[ampel.farbe];
  return (
    <div className={cn("rounded-xl border-2 p-3 leading-snug", FARBE[ampel.farbe], className)}>
      {/* Nur die Meldung vorlesen, nicht die Schaltfläche darunter. */}
      <div role="status" className="flex items-start gap-2.5">
        <Symbol aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
        <div className="min-w-0">
          <p className="font-semibold">{ampel.titel}</p>
          {ampel.zusatz && <p className="text-foreground">{ampel.zusatz}</p>}
          {fehler && <p className="mt-1 font-medium text-destructive">{fehler}</p>}
        </div>
      </div>
      {ampel.knopf && (
        <Button variant={ampel.farbe === "rot" ? "default" : "outline"} className={cn("mt-2 w-full", ampel.farbe !== "rot" && "border-input bg-card")} onClick={ampel.knopf.tu}>
          {ampel.knopf.text}
        </Button>
      )}
    </div>
  );
}

/** Nur das Zeichen, am Handy neben der Suche. */
export function Speicherzeichen() {
  const ampel = useAmpel();
  if (!ampel) return null;
  const Symbol = ampel.symbol ?? SYMBOL[ampel.farbe];
  return (
    <Link
      to="/einstellungen"
      aria-label={[ampel.titel, ampel.zusatz].filter(Boolean).join(". ")}
      className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg border-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring", FARBE[ampel.farbe])}
    >
      <Symbol aria-hidden="true" className="size-6" />
    </Link>
  );
}
