import { HeartHandshake } from "lucide-react";
import { useId } from "react";
import { BESCHRIFTUNG, LEISTENKNOPF } from "@/components/Baumkopf";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { schalteElternangaben, useElternangaben } from "@/lib/geraeteschalter";
import { cn } from "@/lib/utils";
import { hatElternangaben } from "@/model/elternart";
import { useStand } from "@/stand/kontext";

const NAME = "Stief-, Adoptiv- und Pflegeeltern zeigen";

/**
 * Schalter für Baum und Schaubilder. Fehlt, solange niemand solche Eltern hat. `leiste`: Knopf für die Zeile darüber,
 * `immer`: in den Einstellungen, damit er sich auch ohne Beispiel finden lässt.
 */
export function Elternwahl({ leiste, immer, className }: { leiste?: boolean; immer?: boolean; className?: string }) {
  const id = useId();
  const { baum } = useStand();
  const an = useElternangaben();
  if (!immer && !Object.values(baum.personen).some(hatElternangaben)) return null;
  if (leiste) {
    return (
      <Button variant="outline" className={cn(LEISTENKNOPF, "aria-pressed:border-primary aria-pressed:bg-accent", className)} title={NAME} aria-label={NAME} aria-pressed={an} onClick={schalteElternangaben}>
        <HeartHandshake aria-hidden="true" /><span className={BESCHRIFTUNG}>Stiefeltern usw.</span>
      </Button>
    );
  }
  return (
    <div className={cn("flex min-h-11 items-center gap-2 print:hidden", className)}>
      <Switch id={id} checked={an} onCheckedChange={schalteElternangaben} />
      <Label htmlFor={id} className="flex min-h-11 items-center text-base leading-snug">{NAME}</Label>
    </div>
  );
}
