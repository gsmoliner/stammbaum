import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  /** Wofür der Regler steht, etwa „Jahr“ oder „Alter“. */
  name: string;
  von: number;
  bis: number;
  wert: number;
  onWert: (wert: number) => void;
  /** Millisekunden je Schritt beim Abspielen. */
  takt: number;
  einheit?: string;
}

/** Schieber mit Abspielen für Bilder, die sich mit der Zeit ändern. */
export function Zeitregler({ name, von, bis, wert, onWert, takt, einheit }: Props) {
  const [spielt, setzeSpielt] = useState(false);
  const melde = useRef(onWert);
  useEffect(() => {
    melde.current = onWert;
  });
  const laeuft = spielt && wert < bis;
  useEffect(() => {
    if (!laeuft) return;
    const uhr = setTimeout(() => melde.current(wert + 1), takt);
    return () => clearTimeout(uhr);
  }, [laeuft, wert, takt]);
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2 sm:gap-4 sm:px-4">
      <Button
        size="icon"
        className="shrink-0 rounded-full"
        aria-label={laeuft ? "Anhalten" : "Abspielen"}
        onClick={() => {
          if (!laeuft && wert >= bis) onWert(von);
          setzeSpielt(!laeuft);
        }}
      >
        {laeuft ? <Pause /> : <Play />}
      </Button>
      <input
        type="range"
        aria-label={name}
        min={von}
        max={bis}
        value={wert}
        onChange={(e) => {
          setzeSpielt(false);
          onWert(Number(e.target.value));
        }}
        className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
      />
      <output className="min-w-14 shrink-0 text-right font-serif text-2xl font-semibold whitespace-nowrap tabular-nums">
        {wert}
        {einheit && ` ${wert === 1 && einheit === "Jahre" ? "Jahr" : einheit}`}
      </output>
    </div>
  );
}
