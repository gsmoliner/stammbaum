import { Check } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BeitragZeigen } from "@/components/EigeneBeitraege";
import { LueckeFuellen } from "@/components/LueckeFuellen";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useBeitraege } from "@/lib/beitraege";
import { kurzName } from "@/model/abfragen";
import { mitEigenen } from "@/model/beitrag";
import { StandKontext, useStand, type Luecke, type Mitbauen as Zugang } from "@/stand/kontext";

/**
 * Um die Ansichten des Stammbaums: Darf ein Gast vorschlagen, sieht er dort „+“ an den Lücken und seine eigenen
 * Einträge gestrichelt. Alle anderen Seiten rechnen weiter mit dem, was wirklich im Stammbaum steht.
 */
export function Mitbauen({ children }: { children: ReactNode }) {
  const stand = useStand();
  const { baum: echt, gast } = stand;
  const beitraege = useBeitraege();
  const [luecke, setzeLuecke] = useState<Luecke>();
  const [gezeigt, setzeGezeigt] = useState<string>();
  const [danke, setzeDanke] = useState(0);
  const schlitz = gast?.schlitz;
  const wert = useMemo(() => {
    if (!schlitz) return stand;
    const { baum, eigene } = mitEigenen(echt, beitraege);
    const mitbauen: Zugang = { echt, eigene, fuelle: setzeLuecke, zeige: setzeGezeigt };
    return { ...stand, baum, mitbauen };
  }, [stand, schlitz, echt, beitraege]);

  useEffect(() => {
    if (!danke) return;
    const uhr = setTimeout(() => setzeDanke(0), 6000);
    return () => clearTimeout(uhr);
  }, [danke]);

  const beitrag = gezeigt ? wert.mitbauen?.eigene.get(gezeigt) : undefined;
  const wer = gezeigt ? wert.baum.personen[gezeigt] : undefined;
  return (
    <StandKontext.Provider value={wert}>
      {children}
      {schlitz && luecke && (
        <LueckeFuellen
          luecke={luecke}
          baum={echt}
          schlitz={schlitz}
          onZu={() => setzeLuecke(undefined)}
          onFertig={() => {
            setzeLuecke(undefined);
            setzeDanke((n) => n + 1);
          }}
        />
      )}
      {beitrag && wer && (
        <Dialog open onOpenChange={(offen) => !offen && setzeGezeigt(undefined)}>
          <DialogContent>
            <DialogTitle>{kurzName(wer)}</DialogTitle>
            <DialogDescription>Von dir eingetragen, wird noch geprüft.</DialogDescription>
            <BeitragZeigen beitrag={beitrag} person={echt.personen[beitrag.personId]} onZu={() => setzeGezeigt(undefined)} />
          </DialogContent>
        </Dialog>
      )}
      {schlitz && (
        <div role="status" className="pointer-events-none fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-40 flex justify-center px-4 print:hidden">
          {danke > 0 && <p className="flex items-center gap-2 rounded-xl border border-input bg-card px-4 py-2 font-medium shadow-lg"><Check aria-hidden="true" className="size-5 shrink-0 text-primary" />Danke! Dein Eintrag wird jetzt geprüft.</p>}
        </div>
      )}
    </StandKontext.Provider>
  );
}
