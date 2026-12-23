import { Check } from "lucide-react";
import { Link } from "react-router";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import type { Hinweis } from "@/gedcom/import";
import { vollerName } from "@/model/abfragen";
import type { Stammbaum } from "@/model/typen";

interface Props {
  baum: Stammbaum;
  hinweise: Hinweis[];
  /** Fehlt in der Vorschau: Dort gibt es die Personen noch nicht, also weder Verweise noch Abhaken. */
  onErledigt?: (hinweis: Hinweis) => void;
}

/** Unklare Stellen aus dem Einlesen, nach Art gruppiert. */
export function HinweisListe({ baum, hinweise, onErledigt }: Props) {
  const gruppen = new Map<string, Hinweis[]>();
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
                const person = h.personId ? baum.personen[h.personId] : undefined;
                return (
                  <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-1 basis-60">
                      {person && (onErledigt ? (
                        <Link to={`/person/${person.id}`} className="inline-flex min-h-11 items-center font-semibold text-primary underline">
                          {vollerName(person)}
                        </Link>
                      ) : (
                        <p className="font-semibold">{vollerName(person)}</p>
                      ))}
                      <p className="break-words whitespace-pre-line">{h.text}</p>
                    </div>
                    {onErledigt && (
                      <Button variant="outline" onClick={() => onErledigt(h)}>
                        <Check aria-hidden="true" />
                        Erledigt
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
