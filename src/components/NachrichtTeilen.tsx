import { Copy, Mail, MessageCircle, Share2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { titelVon } from "@/model/titel";
import { useStand } from "@/stand/kontext";

interface Props {
  adresse: string;
  text: string;
  empfaenger?: string;
  /** Wenn die Adresse gleich daneben schon steht. */
  ohneAdresse?: boolean;
  className?: string;
  /** Weitere Knöpfe in derselben Reihe. */
  children?: ReactNode;
}

/** Fertige Nachricht mit einem Link, zum Verschicken auf dem gewohnten Weg. Bei jedem Link dieselben Knöpfe. */
export function NachrichtTeilen({ adresse, text, empfaenger = "", ohneAdresse, className, children }: Props) {
  const { baum } = useStand();
  const [kopiert, setzeKopiert] = useState("");
  const nachricht = encodeURIComponent(`${text}\n${adresse}`);
  const kopiere = async () => {
    try {
      await navigator.clipboard.writeText(adresse);
      setzeKopiert("Kopiert. Du kannst den Link jetzt in eine Nachricht einfügen.");
    } catch {
      setzeKopiert(`Kopieren geht hier nicht. Bitte markiere die Adresse${ohneAdresse ? `: ${adresse}` : "."}`);
    }
  };
  return (
    <div>
      {!ohneAdresse && <p className="mb-3 font-mono text-base break-all select-all">{adresse}</p>}
      <div className={cn("flex flex-wrap gap-2", className)}>
        <Button asChild>
          <a href={`https://wa.me/?text=${nachricht}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" />WhatsApp</a>
        </Button>
        <Button asChild variant="outline">
          <a href={`mailto:${encodeURIComponent(empfaenger)}?subject=${encodeURIComponent(titelVon(baum))}&body=${nachricht}`}><Mail aria-hidden="true" />E-Mail</a>
        </Button>
        {"share" in navigator && (
          <Button variant="outline" onClick={() => void navigator.share({ text, url: adresse }).catch(() => {})}><Share2 aria-hidden="true" />Anders verschicken</Button>
        )}
        <Button variant="outline" onClick={() => void kopiere()}><Copy aria-hidden="true" />Link kopieren</Button>
        {children}
      </div>
      <p role="status" className="mt-2 wrap-anywhere">{kopiert}</p>
    </div>
  );
}
