import { RefreshCw } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useNeueFassung } from "@/lib/fassung";
import { cn } from "@/lib/utils";
import { erlaubeVerlassen } from "@/lib/verlassen";
import { useStand } from "@/stand/kontext";

/** So lange auf das Sichern warten, bevor gefragt wird. */
const GEDULD = 10_000;

function ladeNeu() {
  erlaubeVerlassen();
  window.location.reload();
}

/** Lädt die App neu, damit neueste Fassung und neuester Stand aus Google Drive da sind. Sichert vorher Offenes. */
export function Aktualisieren({ className, text = "Aktualisieren", ...rest }: { text?: string } & Omit<React.ComponentProps<typeof Button>, "onClick" | "children">) {
  const { beispiel, gast, speicherstand, speichereNochmal, drive, fotos } = useStand();
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const [lage, setzeLage] = useState<"ruhig" | "sichert" | "fragt">("ruhig");
  const hierFertig = !!beispiel || !!gast || speicherstand === "gespeichert";
  const allesFertig = hierFertig && !(drive?.email && (drive.offen || offeneFotos > 0));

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

/** Erscheint von selbst, lädt aber nie von selbst neu. */
export function NeueFassung() {
  if (!useNeueFassung()) return null;
  return (
    <aside aria-label="Neue Version" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-primary bg-accent px-4 py-2 text-lg print:hidden">
      <p role="status" className="min-w-40 flex-1 font-medium">Neue Version da</p>
      <Aktualisieren />
    </aside>
  );
}
