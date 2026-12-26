import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { schalteGetrennt, useGetrennt } from "@/lib/geraeteschalter";
import { cn } from "@/lib/utils";

/** Jede Familie für sich, Eingeheiratete stehen dafür zweimal da. `leiste`: in der Zeile über dem Baum, bei wenig Platz kürzer. */
export function Getrenntwahl({ leiste }: { leiste?: boolean }) {
  const id = useId();
  const getrennt = useGetrennt();
  const hoehe = leiste ? "min-h-11 schlank:min-h-9" : "min-h-11";
  return (
    <div className={cn("flex items-center gap-2 print:hidden", hoehe)} title="Jede Familie steht für sich; wer eingeheiratet hat, steht zweimal da">
      <Switch id={id} aria-label="Nach Familien getrennt" checked={getrennt} onCheckedChange={schalteGetrennt} />
      <Label htmlFor={id} className={cn("flex items-center text-base", hoehe)}>
        {leiste ? <><span className="@max-[92rem]:hidden">Nach Familien getrennt</span><span aria-hidden="true" className="@min-[92rem]:hidden">Getrennt</span></> : "Nach Familien getrennt"}
      </Label>
    </div>
  );
}
