import { Copy, Mail, MessageCircle, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Anfrage } from "@/drive/ergaenzungen";
import { kurzName, lebtVielleicht } from "@/model/abfragen";
import type { Person } from "@/model/typen";

const adresseVon = (a: Anfrage) => `${window.location.origin}${import.meta.env.BASE_URL}#/e/${a.geheim}`;

/** Fertige Nachricht mit dem Link, zum Verschicken auf dem gewohnten Weg. */
export function BitteTeilen({ anfrage, person }: { anfrage: Anfrage; person: Person }) {
  const [kopiert, setzeKopiert] = useState("");
  const adresse = adresseVon(anfrage);
  const text = lebtVielleicht(person)
    ? `Hallo ${person.vorname || kurzName(person)}, in unserem Stammbaum fehlen noch ein paar Angaben zu dir. Magst du sie hier eintragen?`
    : `Hallo, in unserem Stammbaum fehlen noch Angaben zu ${kurzName(person)}. Weißt du etwas? Dann trag es bitte hier ein:`;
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
          <a href={`mailto:?subject=${encodeURIComponent("Unser Stammbaum")}&body=${nachricht}`}><Mail aria-hidden="true" />E-Mail</a>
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
