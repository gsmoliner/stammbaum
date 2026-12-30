import { Check } from "lucide-react";
import { Link } from "react-router";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import type { Hinweis } from "@/gedcom/import";
import { vollerName } from "@/model/abfragen";
import type { Stammbaum } from "@/model/typen";

interface Props<H> {
  baum: Stammbaum;
  hinweise: H[];
  /** Fehlt in der Vorschau: Dort gibt es die Personen noch nicht, also weder Verweise noch Abhaken. */
  onErledigt?: (hinweis: H) => void;
  knopf?: string;
  /** Was sich gleich hier beheben lässt, etwa ein doppeltes Paar. */
  beheben?: (hinweis: H) => { wort: string; protokoll?: string; tu: () => void }[];
}

/** Unklare Stellen aus dem Einlesen, nach Art gruppiert. */
export function HinweisListe<H extends Hinweis & { andereId?: string }>({ baum, hinweise, onErledigt, knopf = "Erledigt", beheben }: Props<H>) {
  const gruppen = new Map<string, H[]>();
  for (const h of hinweise) gruppen.set(h.gruppe, [...(gruppen.get(h.gruppe) ?? []), h]);
  return (
    <Accordion type="multiple" className="rounded-xl border bg-card px-5 shadow-sm">
      {[...gruppen].map(([gruppe, liste]) => (
        <AccordionItem key={gruppe} value={gruppe}>
          <AccordionTrigger>
            <span>{gruppe} <span className="font-normal text-muted-foreground">({liste.length})</span></span>
          </AccordionTrigger>
          <AccordionContent>
            <ul className="divide-y">
              {liste.map((h, i) => {
                const personen = [h.personId, h.andereId].flatMap((id) => (id && baum.personen[id]) || []);
                return (
                  <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-60">
                      {personen.map((person) => (onErledigt ? (
                        <Link key={person.id} to={`/person/${person.id}`} className="mr-4 inline-flex min-h-11 items-center font-semibold text-primary underline">
                          {vollerName(person)}
                        </Link>
                      ) : (
                        <p key={person.id} className="font-semibold">{vollerName(person)}</p>
                      )))}
                      <p className="break-words whitespace-pre-line">{h.text}</p>
                    </div>
                    {beheben?.(h).map(({ wort, protokoll, tu }) => <Button key={wort} data-knopf={protokoll} className="h-auto min-h-11 whitespace-normal" onClick={tu}>{wort}</Button>)}
                    {onErledigt && (
                      <Button variant="outline" onClick={() => onErledigt(h)}>
                        <Check aria-hidden="true" />
                        {knopf}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
