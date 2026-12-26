import { Camera, Check, RotateCcw } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { hatMaus } from "@/lib/anzeige";

interface Props {
  /** Nur für Vorleseprogramme, wenn mehrere solche Knöpfe auf der Seite stehen: „für Dokumente“. */
  zusatz?: string;
  onDatei: (datei: File) => void;
}

const AUSSEHEN = "border-dashed border-input bg-card has-focus-visible:ring-[3px] has-focus-visible:ring-ring";

/**
 * Am Handy und Tablet öffnet sich die Kamera-App des Geräts, sie kann mehr als jede Webseite. Am Computer gibt es die
 * nicht, daher dort ein eigenes Fenster mit dem Bild der Webcam.
 */
export function FotoAufnehmen({ zusatz, onDatei }: Props) {
  const id = useId();
  const [offen, setzeOffen] = useState(false);
  const inhalt = (
    <>
      <Camera aria-hidden="true" />
      Foto aufnehmen{zusatz && <span className="sr-only"> {zusatz}</span>}
    </>
  );
  if (window.matchMedia?.("(pointer: coarse)").matches && !hatMaus()) {
    return (
      <Button asChild variant="outline" className={AUSSEHEN}>
        <label htmlFor={id} className="cursor-pointer">
          {inhalt}
          <input
            id={id}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            // Sonst bliebe dieselbe Datei beim zweiten Mal unbemerkt.
            onClick={(e) => (e.currentTarget.value = "")}
            onChange={(e) => {
              const [datei] = e.target.files ?? [];
              if (datei) onDatei(datei);
            }}
          />
        </label>
      </Button>
    );
  }
  // Ohne HTTPS oder in sehr alten Browsern gibt es keinen Zugang zur Webcam.
  if (!("mediaDevices" in navigator)) return null;
  return (
    <>
      <Button type="button" variant="outline" className={AUSSEHEN} onClick={() => setzeOffen(true)}>{inhalt}</Button>
      {offen && (
        <Webcam
          onZu={() => setzeOffen(false)}
          onDatei={(datei) => {
            setzeOffen(false);
            onDatei(datei);
          }}
        />
      )}
    </>
  );
}

const FEHLER: Record<string, string> = {
  NotAllowedError: "Der Browser darf die Kamera nicht benutzen. Klicke links neben der Adresse auf das Symbol, erlaube die Kamera und öffne dieses Fenster noch einmal.",
  NotFoundError: "An diesem Computer wurde keine Kamera gefunden.",
  NotReadableError: "Die Kamera wird gerade von einem anderen Programm benutzt. Schließe es und öffne dieses Fenster noch einmal.",
};
const ANDERER = "Die Kamera ließ sich nicht einschalten.";

const zweistellig = (n: number) => String(n).padStart(2, "0");
/** „Foto 2026-12-24 15.04.05.jpg“; ohne Doppelpunkte, die Windows in Dateinamen nicht erlaubt. */
function dateiname(d = new Date()): string {
  const tag = [d.getFullYear(), zweistellig(d.getMonth() + 1), zweistellig(d.getDate())].join("-");
  return `Foto ${tag} ${[d.getHours(), d.getMinutes(), d.getSeconds()].map(zweistellig).join(".")}.jpg`;
}

/** Nur einbinden, solange das Fenster offen ist: Beim Entfernen geht die Kamera aus. */
function Webcam({ onZu, onDatei }: { onZu: () => void; onDatei: (datei: File) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [bereit, setzeBereit] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const [bild, setzeBild] = useState<{ blob: Blob; adresse: string }>();

  useEffect(() => {
    let zu = false;
    let strom: MediaStream | undefined;
    const aus = () => strom?.getTracks().forEach((t) => t.stop());
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((neu) => {
        strom = neu;
        // Die Erlaubnis kann erst nach dem Schließen gekommen sein.
        if (zu) return aus();
        if (video.current) video.current.srcObject = neu;
        neu.getVideoTracks()[0]?.addEventListener("ended", () => setzeFehler("Die Kamera wurde getrennt."));
      })
      .catch((e: unknown) => !zu && setzeFehler(FEHLER[(e as Error).name] ?? ANDERER));
    return () => {
      zu = true;
      aus();
    };
  }, []);
  useEffect(() => () => void (bild && URL.revokeObjectURL(bild.adresse)), [bild]);

  const ausloesen = () => {
    const v = video.current!;
    const flaeche = document.createElement("canvas");
    flaeche.width = v.videoWidth;
    flaeche.height = v.videoHeight;
    flaeche.getContext("2d")!.drawImage(v, 0, 0);
    flaeche.toBlob((blob) => (blob ? setzeBild({ blob, adresse: URL.createObjectURL(blob) }) : setzeFehler("Das Foto ist misslungen. Bitte versuche es noch einmal.")), "image/jpeg", 0.92);
  };

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogTitle>Foto aufnehmen</DialogTitle>
        <DialogDescription>
          {bild ? "Ist alles scharf und gut lesbar?" : "Halte Bild oder Urkunde ruhig und bei gutem Licht vor die Kamera."}
        </DialogDescription>
        {fehler && <p role="alert" className="font-medium text-destructive">{fehler}</p>}
        {bild && <img src={bild.adresse} alt="Aufgenommenes Foto" className="max-h-[60dvh] w-full rounded-lg bg-muted object-contain" />}
        {!fehler && (
          <video
            ref={video}
            autoPlay
            muted
            playsInline
            aria-label="Bild der Kamera"
            onLoadedData={() => setzeBereit(true)}
            className={bild ? "hidden" : "max-h-[60dvh] min-h-40 w-full rounded-lg bg-muted object-contain"}
          />
        )}
        <div className="flex flex-wrap gap-2">
          {bild ? (
            <>
              <Button type="button" size="lg" onClick={() => onDatei(new File([bild.blob], dateiname(), { type: "image/jpeg" }))}><Check aria-hidden="true" />Übernehmen</Button>
              <Button type="button" size="lg" variant="outline" onClick={() => setzeBild(undefined)}><RotateCcw aria-hidden="true" />Noch einmal</Button>
            </>
          ) : (
            !fehler && <Button type="button" size="lg" disabled={!bereit} onClick={ausloesen}><Camera aria-hidden="true" />{bereit ? "Auslösen" : "Kamera startet …"}</Button>
          )}
          <Button type="button" size="lg" variant="outline" onClick={onZu}>Abbrechen</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
