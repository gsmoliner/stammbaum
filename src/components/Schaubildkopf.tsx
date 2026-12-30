import { ChevronDown, Printer, UserRound } from "lucide-react";
import { useId, useState } from "react";
import { useNavigate } from "react-router";
import { Ansichtsmenue, Wahlzeile } from "@/components/Ansichtsmenue";
import { LEISTENKNOPF, Titel } from "@/components/Baumkopf";
import { Elternwahl } from "@/components/Elternwahl";
import { SuchDialog } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { schaubildadresse, SCHAUBILDER, type Art } from "@/lib/schaubilder";
import { useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import type { Person } from "@/model/typen";

export interface Zahl {
  name: string;
  /** Steht hinter der Zahl, weil für den Namen kein Platz ist. */
  kurz: string;
  /** Eigene Beschriftung statt der Zahl. */
  text?: (wert: number) => string;
  wahl: number[];
  wert: number;
  onWert: (wert: number) => void;
}

interface Props {
  person: Person;
  art: Art;
  /** Was zu sehen ist, für Vorleseprogramme und auf Papier, vor „von [Name]“. */
  titel: string;
  zahl: Zahl;
}

/**
 * Über jedem Schaubild dieselbe Zeile wie beim Stammbaum: Umschalter, „von [Name]“, Einstellungen. Jeder Teil ist in
 * allen Ansichten gleich breit, damit beim Wechseln nichts den Platz ändert. Am Handy nimmt die Auswahl nur eine Zeile
 * ein und klappt beim Antippen auf, sonst bliebe für das Bild zu wenig.
 */
export function Schaubildkopf({ person, art, titel, zahl }: Props) {
  const schmal = useSchmal();
  const navigiere = useNavigate();
  const [sucht, setzeSucht] = useState(false);
  const suche = <SuchDialog titel="Person wählen" hinweis="Vorname, Nachname, Rufname oder Geburtsname." offen={sucht} onOffen={setzeSucht} ohne={[person.id]} onWahl={(p) => void navigiere(schaubildadresse(p.id, art))} />;
  const menue = <><Zahlwahl {...zahl} /><Elternwahl zeile /></>;
  if (schmal) {
    return (
      <div data-baumleiste="" className="grid gap-2">
        <div className="flex items-center gap-2 gross:flex-wrap print:hidden">
          <Schaubildwahl art={art} onWahl={(a) => void navigiere(schaubildadresse(person.id, a), { replace: true })} />
          <Ansichtsmenue>{menue}</Ansichtsmenue>
        </div>
        <div className="flex items-center gap-2 gross:flex-wrap">
          <Titel person={person} vor={titel} className="basis-[8.5rem]" />
          <Button variant="outline" className="border-input bg-card px-3 has-[>svg]:px-3" onClick={() => setzeSucht(true)}><UserRound aria-hidden="true" />Andere Person</Button>
        </div>
        {suche}
      </div>
    );
  }
  return (
    <div data-baumleiste="" className="@container/kopf">
      <div data-voll="" className="@container">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
          {/* Alle neun nebeneinander, wenn sie gut lesbar Platz haben, sonst dieselbe Auswahl wie am Handy. */}
          <Schaubildwahl art={art} onWahl={(a) => void navigiere(schaubildadresse(person.id, a), { replace: true })} className="min-w-48 flex-none schlank:h-9 @min-[84rem]/kopf:hidden print:hidden" />
          <div role="group" aria-label="Darstellung" className="hidden rounded-lg border border-input bg-card p-0.5 @min-[84rem]/kopf:flex print:hidden">
            {SCHAUBILDER.map(({ art: a, name, Symbol }) => (
              <button
                key={a}
                type="button"
                aria-pressed={a === art}
                onClick={() => void navigiere(schaubildadresse(person.id, a), { replace: true })}
                className="flex min-h-11 schlank:min-h-[max(32px,2rem-2px)] cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 text-base leading-tight font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                <Symbol aria-hidden="true" className="hidden size-5 @min-[108rem]/kopf:block" />
                {name}
              </button>
            ))}
          </div>
          <Titel person={person} vor={titel} className="basis-[8.5rem]" />
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" className={LEISTENKNOPF} onClick={() => setzeSucht(true)}><UserRound aria-hidden="true" />Andere Person</Button>
            <Ansichtsmenue>{menue}</Ansichtsmenue>
            <Button variant="outline" className={LEISTENKNOPF} onClick={() => window.print()}><Printer aria-hidden="true" />Drucken</Button>
          </div>
        </div>
      </div>
      {suche}
    </div>
  );
}

/** Am Handy und in schmaleren Fenstern: Der Knopf nennt das Schaubild, das zu sehen ist, und öffnet alle zur Auswahl. */
function Schaubildwahl({ art, onWahl, className }: { art: Art; onWahl: (art: Art) => void; className?: string }) {
  const [offen, setzeOffen] = useState(false);
  const { name, Symbol } = SCHAUBILDER.find((a) => a.art === art)!;
  return (
    <>
      <Button variant="outline" className={cn("min-w-0 flex-1 gross:max-sm:min-w-max justify-start border-input bg-card px-3 gross:max-sm:has-[>svg]:px-2 font-semibold", className)} aria-label={`Schaubild wählen: ${name}`} aria-haspopup="dialog" onClick={() => setzeOffen(true)}>
        <Symbol aria-hidden="true" className="text-primary gross:max-sm:hidden" />
        <span className="truncate">{name}</span>
        <ChevronDown aria-hidden="true" className="ml-auto" />
      </Button>
      <Dialog open={offen} onOpenChange={setzeOffen}>
        <DialogContent className="p-4">
          <DialogHeader className="pr-10 text-left">
            <DialogTitle className="text-2xl">Schaubild wählen</DialogTitle>
            <DialogDescription className="sr-only">Neun Arten, dieselbe Familie zu zeigen.</DialogDescription>
          </DialogHeader>
          <div role="group" aria-label="Darstellung" className="grid grid-cols-2 gap-2 lg:grid-cols-3">
            {SCHAUBILDER.map(({ art: a, name: n, Symbol: S }) => (
              <button
                key={a}
                type="button"
                aria-pressed={a === art}
                onClick={() => {
                  setzeOffen(false);
                  onWahl(a);
                }}
                className="flex min-h-18 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-input bg-card px-1 py-2 text-base leading-tight font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                <S aria-hidden="true" className="size-6" />
                {n}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** „Generationen“ oder „Plätze“. */
function Zahlwahl({ name, kurz, text, wahl, wert, onWert }: Zahl) {
  const feld = useId();
  return (
    <Wahlzeile id={feld} name={name}>
      <NativeSelect id={feld} value={wert} onChange={(e) => onWert(Number(e.target.value))}>
        {wahl.map((n) => <NativeSelectOption key={n} value={n}>{text ? text(n) : name === "Generationen" ? n : `${n} ${kurz}`}</NativeSelectOption>)}
      </NativeSelect>
    </Wahlzeile>
  );
}
