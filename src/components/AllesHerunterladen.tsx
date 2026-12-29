import { HardDriveDownload } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { speichereDatei, tagesstempel } from "@/lib/ausgabe";
import { liesErinnerung, merkeErinnerung, type Erinnerung } from "@/lib/erinnerung";
import { sichereAlles } from "@/lib/geraetesicherung";
import { useStand } from "@/stand/kontext";

const tag = (zeit: string) => new Date(zeit).toLocaleDateString("de-AT", { day: "numeric", month: "long", year: "numeric" });

/** Stammbaum, Fotos und Dokumente in einer Datei auf dieses Gerät, unabhängig von Google. */
export function AllesHerunterladen() {
  const { baum, fotos, drive, beispiel } = useStand();
  const [erinnerung, setzeErinnerung] = useState(liesErinnerung);
  const [fortschritt, setzeFortschritt] = useState("");
  const [meldung, setzeMeldung] = useState("");
  const verbunden = !!drive && ["gespeichert", "speichert"].includes(drive.stand);
  const merke = (neu: Erinnerung) => {
    merkeErinnerung(neu);
    setzeErinnerung(neu);
  };

  const lade = async () => {
    setzeMeldung("");
    setzeFortschritt("Bitte warten …");
    try {
      await fotos.oeffne();
      const { zip, fehlt, verkleinert } = await sichereAlles(baum, (id) => fotos.eintrag(id), verbunden ? drive.holeDatei : undefined, (n, von) =>
        setzeFortschritt(von ? `Fotos und Dokumente: ${n} von ${von}` : "Bitte warten …"),
      );
      speichereDatei(zip, `stammbaum-sicherung-${tagesstempel()}.zip`);
      const ohneNetz = verbunden ? "" : " Verbinde dich mit Google und lade noch einmal herunter, dann ist alles in voller Größe dabei.";
      setzeMeldung(
        [
          "Die Datei liegt jetzt bei deinen Downloads. Am sichersten ist sie zusätzlich auf einem USB-Stick.",
          fehlt.length > 0 && `Es ${fehlt.length === 1 ? "fehlt 1 Datei" : `fehlen ${fehlt.length} Dateien`}: ${fehlt.slice(0, 5).map((m) => m.titel ?? m.dateiname).join(", ")}${fehlt.length > 5 ? " …" : ""}.`,
          verkleinert > 0 && `${verkleinert === 1 ? "1 Bild ist" : `${verkleinert} Bilder sind`} nur verkleinert enthalten.`,
        ].filter(Boolean).join(" ") + (fehlt.length || verkleinert ? ohneNetz : ""),
      );
      // Unvollständig, obwohl mehr zu holen wäre: weiter erinnern.
      if (!beispiel && (verbunden || !fehlt.length)) merke({ ...erinnerung, zuletzt: new Date().toISOString(), ruhe: undefined });
    } catch {
      setzeMeldung("Das hat nicht geklappt. Bitte versuche es noch einmal.");
    }
    setzeFortschritt("");
  };

  return (
    <>
      <Button disabled={!!fortschritt} onClick={() => void lade()}>
        <HardDriveDownload aria-hidden="true" />
        {fortschritt || "Alles herunterladen"}
      </Button>
      {meldung && <p role="status" className="mt-3">{meldung}</p>}
      {!beispiel && (
        <>
          {erinnerung.zuletzt && <p className="mt-3 text-muted-foreground">Zuletzt am {tag(erinnerung.zuletzt)}.</p>}
          <div className="mt-2 flex min-h-11 items-center gap-3">
            <Switch id="erinnern" checked={!erinnerung.aus} onCheckedChange={(an) => merke({ ...erinnerung, aus: an ? undefined : true })} />
            <Label htmlFor="erinnern" className="flex min-h-11 cursor-pointer items-center text-base">Auf diesem Gerät alle 30 Tage erinnern</Label>
          </div>
        </>
      )}
    </>
  );
}
