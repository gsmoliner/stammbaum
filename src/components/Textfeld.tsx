import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface Props {
  beschriftung: string;
  hinweis?: string;
  wert: string;
  onWert: (w: string) => void;
  className?: string;
}

export function Textfeld({ beschriftung, hinweis, wert, onWert, className }: Props) {
  const id = useId();
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{beschriftung}</Label>
      <Input id={id} value={wert} maxLength={200} autoComplete="off" onChange={(e) => onWert(e.target.value)} aria-describedby={hinweis && `${id}-hinweis`} />
      {hinweis && <p id={`${id}-hinweis`} className="text-muted-foreground">{hinweis}</p>}
    </div>
  );
}
