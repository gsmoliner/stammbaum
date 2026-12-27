import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useStand } from "@/stand/kontext";

/**
 * Rückgängig nach jeder Änderung. `inLeiste`: am Computer in einer Zeile oben, wo der Hinweis kommen und gehen kann, ohne
 * dass sich etwas verschiebt. In der Seitenleiste nähme er dem Menü Höhe weg, und die Gruppen klappten zu.
 */
export function LetzteAenderung({ className, inLeiste }: { className?: string; inLeiste?: boolean }) {
  const { letzteAenderung, rueckgaengig } = useStand();
  return (
    // Leer bleibt der Bereich zum Vorlesen da, nimmt aber keinen Platz ein.
    <div role="status" className={letzteAenderung ? className : "absolute"}>
      {letzteAenderung && (
        <div className={cn("flex items-center gap-x-1", !inLeiste && "flex-wrap")}>
          <span className={cn(inLeiste && "min-w-0 truncate")} title={inLeiste ? letzteAenderung : undefined}>{letzteAenderung}{!inLeiste && " ·"}</span>
          <Button variant="link" className={cn("h-11 shrink-0 px-1 underline", inLeiste && "schlank:h-9")} onClick={rueckgaengig}>
            <Undo2 aria-hidden="true" />
            Rückgängig
          </Button>
        </div>
      )}
    </div>
  );
}
