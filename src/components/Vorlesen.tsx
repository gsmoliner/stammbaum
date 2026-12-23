import { Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVorlesen } from "@/lib/vorlesen";

/** Schaltfläche zum Vorlesen; fehlt, wenn das Gerät keine deutsche Stimme hat. */
export function Vorlesen({ text }: { text: string }) {
  const vorlesen = useVorlesen(text);
  if (!vorlesen) return null;
  return (
    <Button variant="outline" className="mb-4 border-input bg-card" onClick={vorlesen.schalte}>
      {vorlesen.laeuft ? <Square aria-hidden="true" className="fill-current" /> : <Volume2 aria-hidden="true" />}
      {vorlesen.laeuft ? "Vorlesen beenden" : "Vorlesen"}
    </Button>
  );
}
