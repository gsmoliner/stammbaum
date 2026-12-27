import { Check } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import type { Vertrauter } from "@/drive/ergaenzungen";
import { BeitragZeigen } from "@/components/EigeneBeitraege";
import { LueckeFuellen } from "@/components/LueckeFuellen";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useBeitraege } from "@/lib/beitraege";
import { kurzName } from "@/model/abfragen";
import { mitEigenen } from "@/model/beitrag";
import { laufe } from "@/model/mitbau";
import { StandKontext, useStand, type Luecke, type Mitbauen as Zugang } from "@/stand/kontext";

/**
 * Um die Ansichten des Stammbaums: Darf ein Gast vorschlagen, sieht er dort „+“ an den Lücken und seine eigenen
 * Einträge gestrichelt. Beim Mitbau-Link umschließt es alle Seiten. Der Eigentümer sieht gestrichelt, was über
 * Mitbau-Links gekommen ist und noch wartet.
 */
export function Mitbauen({ children }: { children: ReactNode }) {
  const { gast, mitbauen, drive } = useStand();
  if (mitbauen) return children;
  if (gast) return <BeimGast>{children}</BeimGast>;
  const vertraute = drive?.ergaenzungen.vertraute;
  return vertraute?.length ? <BeimEigentuemer vertraute={vertraute}>{children}</BeimEigentuemer> : children;
}

function BeimEigentuemer({ vertraute, children }: { vertraute: Vertrauter[]; children: ReactNode }) {
  const stand = useStand();
  const { baum: echt } = stand;
  const navigiere = useNavigate();
  const vorschau = useMemo(() => {
    const eigene = new Map<string, string>();
    const baum = vertraute.reduce((bisher, { id, gleich, sendungen }) => {
      const lauf = laufe(bisher, sendungen, { gleich });
      for (const personId of lauf.neue.keys()) eigene.set(personId, id);
      return lauf.baum;
    }, echt);
    return { baum, eigene };
  }, [echt, vertraute]);
  const wert = useMemo(() => {
    if (!vorschau.eigene.size) return stand;
    const { baum, eigene } = vorschau;
    const mitbauen: Zugang = {
      echt, eigene,
      marke: (id) => `von ${vertraute.find((v) => v.id === eigene.get(id))?.name ?? "Gast"}, wartet`,
      zeige: (id) => void navigiere(`/mitbau/${eigene.get(id)}`),
    };
    return { ...stand, baum, mitbauen };
  }, [stand, echt, vorschau, vertraute, navigiere]);
  return <StandKontext.Provider value={wert}>{children}</StandKontext.Provider>;
}

function BeimGast({ children }: { children: ReactNode }) {
  const stand = useStand();
  const { baum: echt, gast } = stand;
  const beitraege = useBeitraege();
  const [luecke, setzeLuecke] = useState<Luecke>();
  const [gezeigt, setzeGezeigt] = useState<string>();
  const [danke, setzeDanke] = useState(0);
  const schlitz = gast?.schlitz;
  const mitbau = gast?.mitbau;
  const vorschau = useMemo(() => {
    if (mitbau) {
      const { baum, neue } = laufe(echt, beitraege, { gleich: mitbau.gleich });
      return { baum, eigene: neue };
    }
    const { baum, eigene } = mitEigenen(echt, beitraege);
    return { baum, eigene: new Map([...eigene].map(([id, b]) => [id, b.brief])) };
  }, [echt, beitraege, mitbau]);
  const wert = useMemo(() => {
    if (!schlitz) return stand;
    const mitbauen: Zugang = { echt, eigene: vorschau.eigene, marke: () => "von dir, wird geprüft", fuelle: setzeLuecke, zeige: setzeGezeigt, ...(mitbau && { weiter: true }) };
    return { ...stand, baum: vorschau.baum, mitbauen };
  }, [stand, schlitz, echt, vorschau, mitbau]);

  useEffect(() => {
    if (!danke) return;
    const uhr = setTimeout(() => setzeDanke(0), 6000);
    return () => clearTimeout(uhr);
  }, [danke]);

  const brief = gezeigt && vorschau.eigene.get(gezeigt);
  const beitrag = brief ? beitraege.find((b) => b.brief === brief) : undefined;
  const wer = gezeigt ? wert.baum.personen[gezeigt] : undefined;
  return (
    <StandKontext.Provider value={wert}>
      {children}
      {schlitz && luecke && (
        <LueckeFuellen
          luecke={luecke}
          // Beim Mitbauen kennt der Eigentümer auch die eigenen neuen Familien.
          baum={mitbau ? wert.baum : echt}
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
