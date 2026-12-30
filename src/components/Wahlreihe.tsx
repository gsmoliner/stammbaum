import { useId } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface Props<W extends string> {
  frage: string;
  wahl: readonly (readonly [wert: W, text: string])[];
  wert?: W;
  onWert: (wert: W) => void;
  fehlerId?: string;
  className?: string;
}

/** Eine kurze Frage mit offen dastehenden Antworten. Ohne `wert` ist nichts vorgewählt. */
export function Wahlreihe<W extends string>({ frage, wahl, wert, onWert, fehlerId, className }: Props<W>) {
  const id = useId();
  return (
    // „radiogroup“, weil sich eine gewöhnliche Gruppe für Vorleseprogramme nicht als fehlerhaft kennzeichnen lässt.
    <fieldset role="radiogroup" aria-invalid={!!fehlerId} aria-describedby={fehlerId} className={cn("min-w-0", fehlerId && "rounded-sm outline-2 outline-offset-4 outline-destructive", className)}>
      <legend className="font-medium">{frage}</legend>
      <div className="flex flex-wrap gap-x-6">
        {wahl.map(([w, text]) => (
          <Label key={w} className="min-h-11 text-base font-normal">
            <input type="radio" name={id} className="size-5 shrink-0 accent-primary" checked={wert === w} onChange={() => onWert(w)} />
            {text}
          </Label>
        ))}
      </div>
    </fieldset>
  );
}

/** Dieselbe Frage als Knöpfe nebeneinander, für wenige kurze Antworten, die man ständig braucht. */
export function Knopfwahl<W extends string>({ frage, wahl, wert, onWert, className }: Props<W>) {
  const id = useId();
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="mb-1.5 leading-none font-medium">{frage}</legend>
      <div className="grid max-w-xl grid-cols-3 gap-2">
        {wahl.map(([w, text]) => (
          <label
            key={w}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-input bg-card px-2 py-1 text-center leading-tight font-medium shadow-xs hover:bg-accent has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring dicht:min-h-9"
          >
            <input type="radio" name={id} className="sr-only" checked={wert === w} onChange={() => onWert(w)} />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
