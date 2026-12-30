import { useId } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface Props {
  /** „Ja“ gilt auch ohne Datum. */
  verstorben: boolean;
  tod: string;
  /** Was als Geburtsdatum daneben steht. */
  geburt?: string;
  onWert: (neu: { verstorben: boolean; tod: string }) => void;
  className?: string;
}

/** Häkchen „Verstorben“ und darunter das Datum. So muss niemand ein Datum erfinden, um jemanden als verstorben einzutragen. */
export function VerstorbenFelder({ verstorben, tod, geburt, onWert, className }: Props) {
  // Ein Datum aus einem älteren Entwurf sagt dasselbe.
  const an = verstorben || !!tod.trim();
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Haken beschriftung="Verstorben" an={an} onAn={(ja) => onWert({ verstorben: ja, tod: "" })} />
      {an && (
        <>
          <DatumFeld beschriftung="Sterbedatum" geburt={geburt} wert={tod} onWert={(neu) => onWert({ verstorben: true, tod: neu })} />
          <p className="leading-snug text-muted-foreground">Unbekannt? Dann lass das Datum leer.</p>
        </>
      )}
    </div>
  );
}

export function Haken({ beschriftung, an, onAn, className }: { beschriftung: string; an: boolean; onAn: (an: boolean) => void; className?: string }) {
  const id = useId();
  return (
    <Label htmlFor={id} className={cn("min-h-11 cursor-pointer items-center gap-3 text-base leading-snug font-normal", className)}>
      <input id={id} type="checkbox" className="size-5 shrink-0 accent-primary" checked={an} onChange={(e) => onAn(e.target.checked)} />
      {beschriftung}
    </Label>
  );
}
