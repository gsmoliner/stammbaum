import { useId } from "react";
import { Schalterzeile } from "@/components/Ansichtsmenue";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { schalteUebereinander, useUebereinander } from "@/lib/geraeteschalter";
import { useRichtung } from "@/lib/richtung";
import { istLiegend } from "@/model/richtung";

const NAME = "Partner übereinander";

/**
 * Partner in einer Spalte statt nebeneinander. Fehlt, wo die Generationen nebeneinander stehen: Dort ist es immer so.
 * `zeile`: im Menü „Ansicht“ samt Erklärung, `gesperrt`: solange gar keine Partner zu sehen sind.
 */
export function Partnerwahl({ zeile, gesperrt }: { zeile?: boolean; gesperrt?: boolean }) {
  const id = useId();
  const an = useUebereinander();
  if (istLiegend(useRichtung())) return null;
  if (zeile) return <Schalterzeile name={NAME} hinweis="Das Bild wird schmaler, dafür höher." an={an} onAn={schalteUebereinander} gesperrt={gesperrt} />;
  return (
    <div className="flex min-h-11 items-center gap-2 print:hidden">
      <Switch id={id} aria-label={NAME} checked={an} onCheckedChange={schalteUebereinander} />
      <Label htmlFor={id} className="flex min-h-11 items-center text-base">{NAME}</Label>
    </div>
  );
}
