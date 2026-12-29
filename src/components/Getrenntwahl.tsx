import { useId } from "react";
import { Schalterzeile } from "@/components/Ansichtsmenue";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { schalteGetrennt, useGetrennt } from "@/lib/geraeteschalter";

const NAME = "Nach Familien getrennt";

/** Jede Familie für sich, Eingeheiratete stehen dafür zweimal da. `zeile`: im Menü „Ansicht“ samt Erklärung. */
export function Getrenntwahl({ zeile }: { zeile?: boolean }) {
  const id = useId();
  const getrennt = useGetrennt();
  if (zeile) return <Schalterzeile name={NAME} hinweis="Keine Linien quer durchs Bild. Wer eingeheiratet hat, steht zweimal da." an={getrennt} onAn={schalteGetrennt} />;
  return (
    <div className="flex min-h-11 items-center gap-2 print:hidden" title="Jede Familie steht für sich; wer eingeheiratet hat, steht zweimal da">
      <Switch id={id} aria-label={NAME} checked={getrennt} onCheckedChange={schalteGetrennt} />
      <Label htmlFor={id} className="flex min-h-11 items-center text-base">{NAME}</Label>
    </div>
  );
}
