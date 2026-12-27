import { Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useVorlesen } from "@/lib/vorlesen";

/** Schaltfläche zum Vorlesen; fehlt, wenn das Gerät keine deutsche Stimme hat. */
export function Vorlesen({ text, className }: { text: string; className?: string }) {
  const vorlesen = useVorlesen(text);
  if (!vorlesen) return null;
  return (
    <Button variant="outline" className={cn("mb-4 border-input bg-card print:hidden", className)} onClick={vorlesen.schalte}>
      {vorlesen.laeuft ? <Square aria-hidden="true" className="fill-current" /> : <Volume2 aria-hidden="true" />}
      {vorlesen.laeuft ? "Vorlesen beenden" : "Vorlesen"}
    </Button>
  );
}
