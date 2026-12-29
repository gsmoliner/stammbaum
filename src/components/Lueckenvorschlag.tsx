import { useEffect } from "react";
import { Artmarke, Einstufung, Entscheiden } from "@/components/Fundkarte";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { jahreVon, MOEGLICH, stufe, useLueckenvorschlaege } from "@/lib/lueckenvorschlaege";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { artVon, fundname, type Elternrolle, type Lueckenvorschlag } from "@/model/funde";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Inhalt des gestrichelten Feldes, im Baum, in der Familie und auf der Personenseite gleich. */
export function Vorschlagsinhalt({ vorschlag, person, className }: { vorschlag: Lueckenvorschlag; person: Person; className?: string }) {
  return (
    <span className="contents print:hidden">
      {/* Die Satzzeichen hört man nur: Ohne sie liefe beim Vorlesen alles ineinander. */}
      <span>{MOEGLICH[vorschlag.fund.rolle]}<span className="sr-only"> von {kurzName(person)}: </span></span>
      <span className={cn("max-w-full font-serif font-semibold wrap-break-word", className)}>{fundname(vorschlag.fund)}<span className="sr-only">, </span></span>
      {jahreVon(vorschlag) && <span>{jahreVon(vorschlag)}<span className="sr-only">, </span></span>}
      <span>{stufe(vorschlag)} · <span className="font-semibold text-primary underline underline-offset-4">Prüfen</span></span>
    </span>
  );
}

interface Props {
  person: Person;
  rolle: Elternrolle;
  onZu: () => void;
  /** Stattdessen von Hand eintragen. */
  onSelbst: () => void;
}

/** Quelle, Begründung und Entscheidung zu einem Vorschlag, ohne den Stammbaum zu verlassen. */
export function VorschlagDialog({ person, rolle, onZu, onSelbst }: Props) {
  const { baum, drive } = useStand();
  const vorschlaege = useLueckenvorschlaege().get(person.id)?.[rolle];
  const stand = drive?.funde.stand;
  const leer = !stand || !vorschlaege?.length;
  // Ist entschieden, ist das Fenster zu Ende; bliebe es gemerkt, ginge es nach „Rückgängig“ von selbst wieder auf.
  useEffect(() => {
    if (leer) onZu();
  }, [leer, onZu]);
  if (!stand || !vorschlaege?.length) return null;
  const { fund, dahinter } = vorschlaege[0]!;
  const weitere = vorschlaege.length - 1;
  return (
    <Dialog open onOpenChange={(auf) => !auf && onZu()}>
      <DialogContent className="sm:max-w-2xl">
        {/* Mit der Tastatur Angesprungenes darf nicht unter den stehenden Knöpfen landen. */}
        <div className="min-w-0 [&_a]:scroll-mb-36 [&_input]:scroll-mb-36 [&_select]:scroll-mb-36">
          <div className="flex flex-wrap gap-2 pr-10"><Artmarke art={artVon(baum, stand, fund)} /><Einstufung wert={fund.sicherheit} /></div>
          <DialogTitle className="mt-3 wrap-break-word">{fundname(fund)}</DialogTitle>
          <DialogDescription className="text-lg wrap-break-word">{[`${MOEGLICH[rolle]} von ${kurzName(person)}`, jahreVon(vorschlaege[0]!)].filter(Boolean).join(" · ")}</DialogDescription>
          {weitere > 0 && <p className="mt-1">{weitere === 1 ? "Es gibt noch einen anderen Vorschlag" : `Es gibt noch ${weitere} andere Vorschläge`} für diese Stelle.</p>}
          {dahinter > 0 && <p className="mt-1">{dahinter === 1 ? "Dahinter wartet noch 1 möglicher Vorfahre." : `Dahinter warten noch ${dahinter} mögliche Vorfahren.`}</p>}
          <Entscheiden key={fund.id} fest fund={fund} stand={stand} onAendere={async (wandle) => void (await drive.funde.aendere(wandle))} />
          <p className="mt-4 text-muted-foreground">„Später“ nimmt den Vorschlag hier weg. Er bleibt unter „Ergänzungen“ bei den Funden.</p>
          <Button variant="ghost" className="mt-1 -ml-2 px-2 text-primary" onClick={() => { onZu(); onSelbst(); }}>Andere Person eintragen</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
