import { Copy, Mail, MessageCircle, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { titelVon } from "@/model/titel";
import { useStand } from "@/stand/kontext";

/** Fertige Nachricht mit einem Link, zum Verschicken auf dem gewohnten Weg. */
export function NachrichtTeilen({ adresse, text, empfaenger = "" }: { adresse: string; text: string; empfaenger?: string }) {
  const { baum } = useStand();
  const [kopiert, setzeKopiert] = useState("");
  const nachricht = encodeURIComponent(`${text}\n${adresse}`);
  const kopiere = async () => {
    try {
      await navigator.clipboard.writeText(adresse);
      setzeKopiert("Kopiert.");
    } catch {
      setzeKopiert("Kopieren geht hier nicht. Bitte markiere die Adresse.");
    }
  };
  return (
    <div>
      <p className="font-mono text-base break-all select-all">{adresse}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild>
          <a href={`https://wa.me/?text=${nachricht}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" />WhatsApp</a>
        </Button>
        <Button asChild variant="outline">
          <a href={`mailto:${encodeURIComponent(empfaenger)}?subject=${encodeURIComponent(titelVon(baum))}&body=${nachricht}`}><Mail aria-hidden="true" />E-Mail</a>
        </Button>
        {"share" in navigator && (
          <Button variant="outline" onClick={() => void navigator.share({ text, url: adresse }).catch(() => {})}><Share2 aria-hidden="true" />Verschicken</Button>
        )}
        <Button variant="outline" onClick={() => void kopiere()}><Copy aria-hidden="true" />Link kopieren</Button>
      </div>
      <p role="status" className="mt-2">{kopiert}</p>
    </div>
  );
}
