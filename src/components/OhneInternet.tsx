import { Smartphone } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { installation, istApple, istInstalliert, istOffline, schalteOfflineAus, schalteOfflineEin } from "@/lib/offline";

/** Schalter „auch ohne Internet“ für dieses Gerät und das Ablegen der App am Startbildschirm. */
export function OhneInternet() {
  const [an, setzeAn] = useState<boolean>();
  const [arbeitet, setzeArbeitet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const installierbar = useSyncExternalStore(installation.beobachte, installation.moeglich);
  useEffect(() => void istOffline().then(setzeAn, () => setzeAn(false)), []);

  const schalte = async (ein: boolean) => {
    setzeArbeitet(true);
    setzeFehler("");
    try {
      await (ein ? schalteOfflineEin() : schalteOfflineAus());
      setzeAn(ein);
    } catch {
      setzeFehler("Das hat nicht geklappt. Bitte prüfe die Internetverbindung und versuche es noch einmal.");
    }
    setzeArbeitet(false);
  };

  return (
    <>
      <div className="flex min-h-11 items-center gap-3">
        <Switch id="ohne-internet" checked={!!an} disabled={an === undefined || arbeitet} onCheckedChange={(ein) => void schalte(ein)} />
        <Label htmlFor="ohne-internet" className="flex min-h-11 cursor-pointer items-center text-base">Auf diesem Gerät ohne Internet öffnen</Label>
      </div>
      <p role="status" className="mt-2 empty:hidden">
        {arbeitet ? "Bitte warten …" : an ? "Bereit. Karte, große Dokumente und das Sichern in Google Drive brauchen weiterhin Internet." : ""}
      </p>
      {fehler && <p role="alert" className="mt-2 font-medium text-destructive">{fehler}</p>}
      {installierbar && (
        <Button variant="outline" className="mt-3" onClick={() => void installation.frage()}>
          <Smartphone aria-hidden="true" />
          Als App installieren
        </Button>
      )}
      {istApple() && !istInstalliert() && (
        <p className="mt-3">
          Am iPhone und iPad: Tippe in Safari auf „Teilen“ und „Zum Home-Bildschirm“. Öffne die App dann von dort, melde dich an und schalte es dort ein.
        </p>
      )}
    </>
  );
}
