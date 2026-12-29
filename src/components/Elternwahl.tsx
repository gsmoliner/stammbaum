import { useId } from "react";
import { Schalterzeile } from "@/components/Ansichtsmenue";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { schalteElternangaben, useElternangaben } from "@/lib/geraeteschalter";
import { cn } from "@/lib/utils";
import { gibtElternangaben } from "@/model/elternart";
import { useStand } from "@/stand/kontext";

const NAME = "Stief-, Adoptiv- und Pflegeeltern zeigen";

/**
 * Schalter für Baum und Schaubilder. Fehlt, solange niemand solche Eltern hat. `zeile`: im Menü „Ansicht“ samt Erklärung, `immer`: in den Einstellungen, damit er
 * sich auch ohne Beispiel finden lässt.
 */
export function Elternwahl({ zeile, immer, className }: { zeile?: boolean; immer?: boolean; className?: string }) {
  const id = useId();
  const { baum } = useStand();
  const an = useElternangaben();
  if (!immer && !gibtElternangaben(baum)) return null;
  if (zeile) return <Schalterzeile name={NAME} hinweis="Ihre Linien sind gestrichelt." an={an} onAn={schalteElternangaben} />;
  return (
    <div className={cn("flex min-h-11 items-center gap-2 print:hidden", className)}>
      <Switch id={id} checked={an} onCheckedChange={schalteElternangaben} />
      <Label htmlFor={id} className="flex min-h-11 items-center text-base leading-snug">{NAME}</Label>
    </div>
  );
}
