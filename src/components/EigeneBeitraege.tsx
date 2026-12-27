import { Clock } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useBeitraege, vergissBeitrag } from "@/lib/beitraege";
import { cn } from "@/lib/utils";
import { nimmZurueck } from "@/lib/vorschlag";
import { beitragszeilen, type Beitrag } from "@/model/beitrag";
import { anschliessende } from "@/model/mitbau";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Was der Gast selbst zu dieser Person geschickt hat und noch niemand entschieden hat. Sonst steht hier nichts. */
export function EigeneBeitraege({ person, className }: { person: Person; className?: string }) {
  const { gast, mitbauen } = useStand();
  const alle = useBeitraege();
  if (!gast) return null;
  if (gast.mitbau) return <BeimMitbauen person={person} className={className} />;
  // Wer im Stammbaum schon gestrichelt dasteht, muss hier nicht noch einmal stehen.
  const imBild = new Set(mitbauen?.eigene.values());
  const eigene = alle.filter((b) => !imBild.has(b.brief) && b.personId === person.id && beitragszeilen(person, b).length);
  if (!eigene.length) return null;
  return (
    <section aria-label="Von dir, wird geprüft" className={cn("rounded-xl border-2 border-dashed border-baumlinie bg-card p-3 leading-snug print:hidden", className)}>
      <p className="flex items-center gap-2 font-medium"><Clock aria-hidden="true" className="size-4 shrink-0" />Von dir, wird geprüft</p>
      {eigene.map((b) => <Beitragsinhalt key={b.brief} beitrag={b} person={person} />)}
    </section>
  );
}

/** Im Mitbau-Link: was zu dieser Person selbst gehört, jedes für sich zurückzunehmen. */
function BeimMitbauen({ person, className }: { person: Person; className?: string }) {
  const { gast, mitbauen } = useStand();
  const alle = useBeitraege();
  const [zurueck, setzeZurueck] = useState<Beitrag>();
  const [wartet, setzeWartet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const entstanden = mitbauen?.eigene.get(person.id);
  const eigene = alle.flatMap((b) => {
    if (b.brief === entstanden) return [b];
    // Verwandte stehen mit eigenem Kästchen im Stammbaum.
    const ohneVerwandte = { ...b, angaben: { ...b.angaben, nochJemand: [] } };
    return (gast!.mitbau!.gleich[b.personId] ?? b.personId) === person.id && beitragszeilen(person, ohneVerwandte).length ? [ohneVerwandte] : [];
  });
  if (!eigene.length) return null;
  const daran = zurueck ? anschliessende(alle, zurueck.brief) : [];
  const nimm = async () => {
    setzeWartet(true);
    setzeFehler("");
    try {
      // Von außen nach innen, damit nie etwas in der Luft hängt, wenn es dazwischen abbricht.
      await nimmZurueck(gast!.schlitz!, [...daran.map((b) => b.brief).reverse(), zurueck!.brief]);
      setzeZurueck(undefined);
      // Diese Person gab es nur durch den Eintrag.
      if (zurueck!.brief === entstanden) window.location.hash = "#/baum";
    } catch {
      setzeFehler("Das hat nicht geklappt. Bitte versuche es noch einmal.");
    }
    setzeWartet(false);
  };
  return (
    <section aria-label="Von dir, wird geprüft" className={cn("rounded-xl border-2 border-dashed border-baumlinie bg-card p-3 leading-snug print:hidden", className)}>
      <p className="flex items-center gap-2 font-medium"><Clock aria-hidden="true" className="size-4 shrink-0" />Von dir, wird geprüft</p>
      <ul className="divide-y">
        {eigene.map((b) => (
          <li key={b.brief} className="py-1">
            <Beitragsinhalt beitrag={b} person={b.brief === entstanden ? undefined : person} />
            <Button variant="ghost" className="-ml-2 px-2 text-primary" onClick={() => setzeZurueck(b)}>Zurücknehmen</Button>
          </li>
        ))}
      </ul>
      <Dialog open={!!zurueck} onOpenChange={(offen) => !offen && !wartet && setzeZurueck(undefined)}>
        <DialogContent>
          <DialogTitle>Eintrag zurücknehmen?</DialogTitle>
          <DialogDescription>
            Er verschwindet hier und kommt nicht mehr zum Prüfen.
            {daran.length > 0 && ` Dasselbe gilt für ${daran.length === 1 ? "1 weiteren Eintrag, der" : `${daran.length} weitere Einträge, die`} daran ${daran.length === 1 ? "hängt" : "hängen"}.`} Schon Übernommenes bleibt im Stammbaum.
          </DialogDescription>
          <div className="flex flex-wrap gap-2">
            <Button disabled={wartet} onClick={() => void nimm()}>{wartet ? "Einen Moment …" : "Zurücknehmen"}</Button>
            <Button variant="outline" disabled={wartet} onClick={() => setzeZurueck(undefined)}>Abbrechen</Button>
          </div>
          <p role="alert" className="font-medium text-destructive empty:hidden">{fehler}</p>
        </DialogContent>
      </Dialog>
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
