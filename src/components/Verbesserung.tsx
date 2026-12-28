import { Lightbulb } from "lucide-react";
import { useId, useState, type ComponentProps, type FormEvent } from "react";
import { useLocation } from "react-router";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { schlageVor } from "@/lib/nutzung";
import { seitenname } from "@/model/nutzung";
import { useStand } from "@/stand/kontext";
import { useWeg } from "@/stand/weg";

/** Knopf samt Fenster für einen Vorschlag an den Verwalter. Nur, wo auch Google Drive in Frage kommt, nie für Gäste. */
export function VerbesserungVorschlagen({ nurZeichen, ...props }: ComponentProps<typeof Button> & { nurZeichen?: boolean }) {
  const { drive } = useStand();
  const [offen, setzeOffen] = useState(false);
  if (!drive) return null;
  return (
    <>
      <Button variant="outline" title={nurZeichen ? "Verbesserung vorschlagen" : undefined} {...props} onClick={() => setzeOffen(true)}>
        <Lightbulb aria-hidden="true" />
        <span className={nurZeichen ? "sr-only" : undefined}>Verbesserung vorschlagen</span>
      </Button>
      {offen && <Fenster onZu={() => setzeOffen(false)} />}
    </>
  );
}

function Fenster({ onZu }: { onZu: () => void }) {
  const id = useId();
  const { pathname } = useLocation();
  const { halte, stelle } = useWeg();
  const [text, setzeText] = useState("");
  const [lage, setzeLage] = useState<"offen" | "schickt" | "da" | "spaeter">("offen");
  // „Mehr“ ist am Handy nur der Weg hierher; gemeint ist die Seite davor.
  const pfad = pathname === "/mehr" ? halte.slice(0, stelle).findLast((h) => h.pfad !== "/mehr")?.pfad : pathname;
  const seite = seitenname((pfad ?? pathname).split("?")[0]!);

  const sende = async (e: FormEvent) => {
    e.preventDefault();
    // Der Knopf kann im React-Baum eines Formulars liegen.
    e.stopPropagation();
    if (!text.trim()) return;
    setzeLage("schickt");
    setzeLage((await schlageVor(text.trim(), seite)) ? "da" : "spaeter");
  };
  const fertig = lage === "da" || lage === "spaeter";
  return (
    <Dialog open onOpenChange={(auf) => !auf && onZu()}>
      <DialogContent className="sm:max-w-xl">
        <DialogTitle>Verbesserung vorschlagen</DialogTitle>
        <DialogDescription className={fertig ? "sr-only" : undefined}>Schreib einfach, was dir auffällt. Es geht nur an den, der die App betreut.</DialogDescription>
        {fertig ? (
          <>
            <p role="status" className="text-lg">
              {lage === "da"
                ? "Danke! Dein Vorschlag ist angekommen."
                : "Danke! Dein Vorschlag ist gemerkt und wird von selbst geschickt, sobald du wieder mit Google verbunden bist."}
            </p>
            <Button size="lg" onClick={onZu}>Schließen</Button>
          </>
        ) : (
          <form onSubmit={(e) => void sende(e)} className="grid gap-3">
            <Label htmlFor={id} className="text-base">Was könnte einfacher oder besser sein?</Label>
            <Textarea id={id} value={text} onChange={(e) => setzeText(e.target.value)} maxLength={3000} rows={5} />
            <p className="text-muted-foreground">Mitgeschickt wird, auf welcher Seite du gerade warst („{seite}“) und mit welchem Gerät.</p>
            <FensterKnoepfe wort={lage === "schickt" ? "Wird geschickt …" : "Abschicken"} gesperrt={!text.trim() || lage === "schickt"} onAbbrechen={onZu} />
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
