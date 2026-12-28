import { Rows2 } from "lucide-react";
import { useId } from "react";
import { LEISTENKNOPF } from "@/components/Baumkopf";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { schalteUebereinander, useUebereinander } from "@/lib/geraeteschalter";
import { useRichtung } from "@/lib/richtung";
import { cn } from "@/lib/utils";
import { istLiegend } from "@/model/richtung";

const NAME = "Partner übereinander";

/**
 * Partner in einer Spalte statt nebeneinander. Fehlt, wo die Generationen nebeneinander stehen: Dort ist es immer so.
 * `leiste`: in der Zeile über dem Baum, dort meist nur das Symbol, damit alles in einer Zeile bleibt.
 */
export function Partnerwahl({ leiste }: { leiste?: boolean }) {
  const id = useId();
  const an = useUebereinander();
  if (istLiegend(useRichtung())) return null;
  if (leiste) {
    return (
      <Button variant="outline" role="switch" aria-checked={an} aria-label={NAME} title={an ? "Partner nebeneinander zeigen" : "Partner übereinander zeigen"} className={cn(LEISTENKNOPF, "aria-checked:border-primary aria-checked:bg-accent")} onClick={schalteUebereinander}>
        <Rows2 aria-hidden="true" /><span className="@max-[106rem]:sr-only">{NAME}</span>
      </Button>
    );
  }
  return (
    <div className="flex min-h-11 items-center gap-2 print:hidden">
      <Switch id={id} aria-label={NAME} checked={an} onCheckedChange={schalteUebereinander} />
      <Label htmlFor={id} className="flex min-h-11 items-center text-base">{NAME}</Label>
    </div>
  );
}
