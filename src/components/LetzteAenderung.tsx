import { Undo2, X } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useStand } from "@/stand/kontext";

/**
 * Rückgängig nach jeder Änderung. `inLeiste`: am Computer und über den großen Bäumen am Handy in einer Zeile, wo der Hinweis kommen und gehen kann, ohne
 * dass sich etwas verschiebt. In der Seitenleiste nähme er dem Menü Höhe weg, und die Gruppen klappten zu.
 */
export function LetzteAenderung({ className, inLeiste }: { className?: string; inLeiste?: boolean }) {
  const { letzteAenderung, geloescht, rueckgaengig, schliesseAenderung } = useStand();
  const navigiere = useNavigate();
  return (
    // Nach dem Löschen landet man oft mitten in einer Liste; der Weg zurück muss trotzdem zu sehen sein.
    // Leer bleibt der Bereich zum Vorlesen da, nimmt aber keinen Platz ein.
    <div role="status" className={letzteAenderung ? cn(className, geloescht && !inLeiste && "sticky top-(--kopfzeile) z-20") : "absolute"}>
      {letzteAenderung && (
        <div className={cn("flex items-center gap-x-1", !inLeiste && "flex-wrap")}>
          <span className={cn(inLeiste && "min-w-0 truncate")} title={inLeiste ? letzteAenderung : undefined}>{letzteAenderung}{!inLeiste && " ·"}</span>
          <Button variant="link" className={cn("h-11 shrink-0 px-1 underline", inLeiste && "schlank:h-9")} onClick={() => {
              rueckgaengig();
              if (geloescht?.seite) void navigiere(geloescht.seite);
            }}>
            <Undo2 aria-hidden="true" />
            Rückgängig
          </Button>
          {geloescht && <Button asChild variant="link" className={cn("h-11 shrink-0 px-1 underline", inLeiste && "schlank:h-9")}><Link to="/einstellungen?bei=papierkorb">Zum Papierkorb</Link></Button>}
          <Button variant="ghost" size="icon" className={cn("ml-auto shrink-0", inLeiste && "schlank:size-9")} aria-label="Hinweis schließen" title="Hinweis schließen" onClick={schliesseAenderung}><X aria-hidden="true" /></Button>
        </div>
      )}
    </div>
  );
}
