import { ChevronDown, FileClock, GalleryHorizontalEnd, History, Printer, Send, Share2, Waypoints } from "lucide-react";
import { Popover } from "radix-ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { FamilysearchKnopf, FamilysearchSuche, Verwandtenwahl } from "@/components/FamilysearchSuche";
import { Button } from "@/components/ui/button";
import { lebtVielleicht } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface Punkt {
  ziel: string;
  symbol: ReactNode;
  name: string;
  /** In der Zeile am PC, wo wenig Platz ist. */
  kurz?: string;
}

function usePunkte(person: Person) {
  const { gast, drive } = useStand();
  const eigener = !!drive && !drive.geteiltVon;
  const alle = (liste: (Punkt | false)[]) => liste.filter((p) => !!p);
  return {
    haeufig: alle([
      { ziel: `/verwandt/-/${person.id}`, symbol: <Waypoints aria-hidden="true" />, name: "Wie sind wir verwandt?", kurz: "Wie verwandt?" },
      !!person.elternFamilieId && { ziel: `/aelteste/${person.id}`, symbol: <History aria-hidden="true" />, name: "Älteste Vorfahren" },
      { ziel: `/diashow/${person.id}`, symbol: <GalleryHorizontalEnd aria-hidden="true" />, name: "Diashow" },
      { ziel: `/buch/${person.id}?umfang=person`, symbol: <Printer aria-hidden="true" />, name: "Drucken" },
    ]),
    selten: alle([
      !gast && { ziel: `/verlauf?person=${person.id}`, symbol: <FileClock aria-hidden="true" />, name: "Änderungen" },
      eigener && { ziel: `/bitten/${person.id}`, symbol: <Send aria-hidden="true" />, name: "Um Ergänzung bitten" },
      eigener && { ziel: `/teilen/${person.id}`, symbol: <Share2 aria-hidden="true" />, name: "Zweig teilen" },
    ]),
    // Namen und Jahr gehen beim Klick an eine fremde Seite; das sollen Lebende selbst entscheiden.
    familysearch: !gast && !lebtVielleicht(person),
  };
}

const LISTE = "justify-self-start -ml-2 px-2 text-primary";

/** Am Handy: alles untereinander in einem Kasten. */
export function Aktionsliste({ person }: { person: Person }) {
  const { haeufig, selten, familysearch } = usePunkte(person);
  const knopf = (p: Punkt) => <Button key={p.ziel} asChild variant="ghost" className={LISTE}><Link to={p.ziel}>{p.symbol}{p.name}</Link></Button>;
  return (
    <div className="-my-2 grid">
      {haeufig.map(knopf)}
      {familysearch && <FamilysearchSuche person={person} />}
      {selten.map(knopf)}
    </div>
  );
}

/** Am PC: eine schlanke Zeile unter dem Kopf, Seltenes unter „Mehr“. */
export function Aktionszeile({ person, className }: { person: Person; className?: string }) {
  const { haeufig, selten, familysearch } = usePunkte(person);
  return (
    <section aria-label="Mehr zu dieser Person" data-dicht className={className}>
      <div className="flex flex-wrap xl:gap-x-1">
        {haeufig.map((p) => <Button key={p.ziel} asChild variant="ghost" className="px-2 text-primary has-[>svg]:px-2 xl:px-3 xl:has-[>svg]:px-3"><Link to={p.ziel}>{p.symbol}{p.kurz ?? p.name}</Link></Button>)}
        {familysearch && <FamilysearchKnopf person={person} />}
        {selten.length > 0 && (
          <Popover.Root>
            <Popover.Trigger asChild>
              <Button type="button" variant="ghost" className="px-2 text-primary has-[>svg]:px-2 xl:px-3 xl:has-[>svg]:px-3">Mehr<ChevronDown aria-hidden="true" /></Button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content data-dicht aria-label="Mehr zu dieser Person" align="start" collisionPadding={8} className="z-50 grid max-w-sm rounded-lg border bg-popover p-2 text-popover-foreground shadow-lg outline-none">
                {selten.map((p) => <Button key={p.ziel} asChild variant="ghost" className="justify-start"><Link to={p.ziel}>{p.symbol}{p.name}</Link></Button>)}
                {familysearch && <Verwandtenwahl person={person} lang className="mt-1 border-t px-4 pt-1" />}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )}
      </div>
    </section>
  );
}
