import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBeitraege, vergissBeitrag } from "@/lib/beitraege";
import { cn } from "@/lib/utils";
import { beitragszeilen, type Beitrag } from "@/model/beitrag";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Was der Gast selbst zu dieser Person geschickt hat und noch niemand entschieden hat. Sonst steht hier nichts. */
export function EigeneBeitraege({ person, className }: { person: Person; className?: string }) {
  const { gast, mitbauen } = useStand();
  const alle = useBeitraege();
  if (!gast) return null;
  // Wer im Stammbaum schon gestrichelt dasteht, muss hier nicht noch einmal stehen.
  const imBild = new Set(mitbauen?.eigene.values());
  const eigene = alle.filter((b) => !imBild.has(b) && b.personId === person.id && beitragszeilen(person, b).length);
  if (!eigene.length) return null;
  return (
    <section aria-label="Von dir, wird geprüft" className={cn("rounded-xl border-2 border-dashed border-baumlinie bg-card p-3 leading-snug print:hidden", className)}>
      <p className="flex items-center gap-2 font-medium"><Clock aria-hidden="true" className="size-4 shrink-0" />Von dir, wird geprüft</p>
      {eigene.map((b) => <Beitragsinhalt key={b.brief} beitrag={b} person={person} />)}
    </section>
  );
}

function Beitragsinhalt({ beitrag, person }: { beitrag: Beitrag; person?: Person }) {
  const bilder = beitrag.bilder?.filter(Boolean) ?? [];
  return (
    <>
      <ul>{beitragszeilen(person, beitrag).map((z, i) => <li key={i} className="mt-1 line-clamp-4 whitespace-pre-line wrap-break-word">{z}</li>)}</ul>
      {bilder.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {bilder.map((b, i) => <img key={i} src={b} alt={`Dein Foto ${i + 1}`} className="h-24 max-w-40 rounded-lg border-2 border-dashed border-baumlinie object-cover" />)}
        </div>
      )}
    </>
  );
}

/** Inhalt des Fensters zu einem gestrichelten Kästchen. */
export function BeitragZeigen({ beitrag, person, onZu }: { beitrag: Beitrag; person?: Person; onZu: () => void }) {
  return (
    <>
      <div className="leading-snug"><Beitragsinhalt beitrag={beitrag} person={person} /></div>
      <p>Das siehst vorerst nur du auf diesem Gerät. Stimmt etwas nicht, schick es einfach noch einmal richtig.</p>
      <div>
        <Button variant="outline" onClick={() => { vergissBeitrag(beitrag.brief); onZu(); }}>Bei mir ausblenden</Button>
      </div>
    </>
  );
}
