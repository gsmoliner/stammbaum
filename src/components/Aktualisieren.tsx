import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { meldungGesehen, useNeueFassung, wennUngestoert, wurdeAktualisiert } from "@/lib/fassung";
import { cn } from "@/lib/utils";
import { erlaubeVerlassen } from "@/lib/verlassen";
import { useStand } from "@/stand/kontext";

/** So lange auf das Sichern warten, bevor gefragt wird. */
const GEDULD = 10_000;

function ladeNeu() {
  erlaubeVerlassen();
  window.location.reload();
}

/** Ob beim Neuladen nichts verloren ginge: hier im Browser und, soweit verbunden, in Google Drive. */
function useGesichert() {
  const { beispiel, gast, speicherstand, drive, fotos } = useStand();
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const hierFertig = !!beispiel || !!gast || speicherstand === "gespeichert";
  return { hierFertig, allesFertig: hierFertig && !(drive?.email && (drive.offen || offeneFotos > 0)) };
}

/** Lädt die App neu, damit neueste Fassung und neuester Stand aus Google Drive da sind. Sichert vorher Offenes. */
export function Aktualisieren({ className, text = "Aktualisieren", ...rest }: { text?: string } & Omit<React.ComponentProps<typeof Button>, "onClick" | "children">) {
  const { speichereNochmal, drive } = useStand();
  const { hierFertig, allesFertig } = useGesichert();
  const [lage, setzeLage] = useState<"ruhig" | "sichert" | "fragt">("ruhig");

  useEffect(() => {
    if (lage !== "sichert") return;
    if (allesFertig) ladeNeu();
    const uhr = setTimeout(() => setzeLage("fragt"), GEDULD);
    return () => clearTimeout(uhr);
  }, [lage, allesFertig]);

  const beginne = () => {
    if (allesFertig) return ladeNeu();
    speichereNochmal();
    // Ohne Verbindung käme beim Warten nichts heraus.
    setzeLage(hierFertig && (drive?.stand === "getrennt" || !navigator.onLine) ? "fragt" : "sichert");
  };

  return (
    <>
      <Button {...rest} className={className} disabled={lage === "sichert"} onClick={beginne}>
        <RefreshCw aria-hidden="true" className={cn(lage === "sichert" && "animate-spin motion-reduce:animate-none")} />
        {lage === "sichert" ? "Wird gesichert …" : text}
      </Button>
      <AlertDialog open={lage === "fragt"} onOpenChange={(auf) => !auf && setzeLage("ruhig")}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Trotzdem aktualisieren?</AlertDialogTitle>
            <AlertDialogDescription>
              {hierFertig
                ? "Deine letzten Änderungen sind noch nicht in Google Drive. Sie liegen auf diesem Gerät und bleiben dort erhalten."
                : "Deine letzte Änderung ließ sich noch nicht speichern. Beim Aktualisieren ginge sie verloren."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant={hierFertig ? "default" : "destructive"} onClick={ladeNeu}>Aktualisieren</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Erscheint, bis die App in einem ruhigen Moment von selbst neu lädt oder jemand den Knopf drückt. */
export function NeueFassung() {
  const neu = useNeueFassung();
  const { beispiel, letzteAenderung, drive } = useStand();
  const { allesFertig } = useGesichert();
  // Änderungen am Beispiel liegen nur im Arbeitsspeicher. In Drive darf nichts unterwegs oder zu entscheiden sein.
  const gesichert = allesFertig && !(beispiel && letzteAenderung) && !(drive && ["verbindet", "speichert", "konflikt"].includes(drive.stand));
  const jetzt = useRef(gesichert);
  useEffect(() => {
    jetzt.current = gesichert;
  }, [gesichert]);
  useEffect(() => (neu ? wennUngestoert(() => jetzt.current, ladeNeu) : undefined), [neu]);

  if (!neu) return null;
  return (
    <aside aria-label="Neue Version" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-primary bg-accent px-4 py-2 text-lg print:hidden">
      <p role="status" className="min-w-[min(10rem,100%)] flex-1 font-medium">Neue Version da</p>
      <Aktualisieren />
    </aside>
  );
}

const LESEZEIT = 12_000;

/** Kurze Meldung nach dem Wechsel. Schwebt und fängt keine Klicks ab, damit nichts darunter verrutscht. */
export function WurdeAktualisiert() {
  const { gast } = useStand();
  const [zeigt, setzeZeigt] = useState(wurdeAktualisiert);
  useEffect(() => {
    if (!zeigt) return;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    // Im Hintergrund neu geladen: Die Zeit läuft erst, wenn jemand hinsieht.
    const beginne = () => {
      if (document.visibilityState !== "visible") return;
      uhr ??= setTimeout(() => {
        meldungGesehen();
        setzeZeigt(false);
      }, LESEZEIT);
    };
    beginne();
    document.addEventListener("visibilitychange", beginne);
    return () => {
      clearTimeout(uhr);
      document.removeEventListener("visibilitychange", beginne);
    };
  }, [zeigt]);
  // Gästen sagt das nichts.
  if (!zeigt || gast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-24 z-30 flex justify-center lg:bottom-6 print:hidden">
      <p role="status" className="rounded-xl border-2 border-primary bg-card px-5 py-3 text-lg font-medium shadow-lg">Die App wurde aktualisiert</p>
    </div>
  );
}
