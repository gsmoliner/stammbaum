import { ChevronDown, Printer, UserRound } from "lucide-react";
import { useId, useState } from "react";
import { useNavigate } from "react-router";
import { BESCHRIFTUNG, LEISTENKNOPF, Titel } from "@/components/Baumkopf";
import { Elternwahl } from "@/components/Elternwahl";
import { SuchDialog } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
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
  if (schmal) {
    return (
      <div data-baumleiste="" className="grid gap-2">
        <div className="flex items-center gap-2 print:hidden">
          <Schaubildwahl art={art} onWahl={(a) => void navigiere(schaubildadresse(person.id, a), { replace: true })} />
          <Elternwahl leiste className="px-3 [&>span]:sr-only" />
          <Button variant="outline" size="icon" className="border-input bg-card" aria-label="Andere Person" onClick={() => setzeSucht(true)}><UserRound aria-hidden="true" /></Button>
        </div>
        <div className="flex items-center gap-2">
          <Titel person={person} vor={titel} className="basis-[8.5rem]" />
          <Zahlwahl {...zahl} />
        </div>
        {suche}
      </div>
    );
  }
  return (
    <div data-baumleiste="" className="@container/kopf">
      <div data-voll="" className="@container">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 flach:eng:gap-x-1">
          <div role="group" aria-label="Darstellung" className="flex flex-wrap rounded-lg border border-input bg-card p-0.5 print:hidden">
            {SCHAUBILDER.map(({ art: a, name, Symbol }) => (
              <button
                key={a}
                type="button"
                aria-pressed={a === art}
                onClick={() => void navigiere(schaubildadresse(person.id, a), { replace: true })}
                className="flex min-h-11 schlank:min-h-[max(32px,2rem-2px)] cursor-pointer items-center justify-center gap-1.5 rounded-md px-1 flach:px-[3px] text-base leading-tight font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground @min-[76rem]/kopf:px-2.5 flach:@min-[76rem]/kopf:px-2.5"
              >
                <Symbol aria-hidden="true" className="hidden size-5 @min-[108rem]/kopf:block" />
                {name}
              </button>
            ))}
          </div>
          <Titel person={person} vor={titel} className="basis-[8.5rem] flach:eng:basis-20" />
          <div className="flex shrink-0 items-center gap-2 flach:eng:gap-1">
            <Zahlwahl {...zahl} />
            <Button variant="outline" className={cn(LEISTENKNOPF, "eng:px-2 flach:eng:has-[>svg]:px-2.5")} title="Andere Person" onClick={() => setzeSucht(true)}>
              <UserRound aria-hidden="true" /><span className={BESCHRIFTUNG}>Andere Person</span>
            </Button>
            <Elternwahl leiste className="eng:px-2 flach:eng:has-[>svg]:px-2.5" />
            <Button variant="outline" className={cn(LEISTENKNOPF, "eng:px-2 flach:eng:has-[>svg]:px-2.5")} title="Drucken" onClick={() => window.print()}>
              <Printer aria-hidden="true" /><span className={BESCHRIFTUNG}>Drucken</span>
            </Button>
          </div>
        </div>
      </div>
      {suche}
    </div>
  );
}

/** Am Handy: Der Knopf nennt das Schaubild, das zu sehen ist, und öffnet alle zur Auswahl. */
function Schaubildwahl({ art, onWahl }: { art: Art; onWahl: (art: Art) => void }) {
  const [offen, setzeOffen] = useState(false);
  const { name, Symbol } = SCHAUBILDER.find((a) => a.art === art)!;
  return (
    <>
      <Button variant="outline" className="min-w-0 flex-1 justify-start border-input bg-card px-3 font-semibold" aria-label={`Schaubild wählen: ${name}`} aria-haspopup="dialog" onClick={() => setzeOffen(true)}>
        <Symbol aria-hidden="true" className="text-primary" />
        <span className="truncate">{name}</span>
        <ChevronDown aria-hidden="true" className="ml-auto" />
      </Button>
      <Dialog open={offen} onOpenChange={setzeOffen}>
        <DialogContent className="p-4">
          <DialogHeader className="pr-10 text-left">
            <DialogTitle className="text-2xl">Schaubild wählen</DialogTitle>
            <DialogDescription className="sr-only">Acht Arten, dieselbe Familie zu zeigen.</DialogDescription>
          </DialogHeader>
          <div role="group" aria-label="Darstellung" className="grid grid-cols-2 gap-2">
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

/** „Generationen“ oder „Plätze“, immer gleich breit. */
function Zahlwahl({ name, kurz, text, wahl, wert, onWert }: Zahl) {
  const feld = useId();
  return (
    <div className="flex shrink-0 items-center gap-2 print:hidden">
      <Label htmlFor={feld} className="sr-only text-base">{name}</Label>
      <NativeSelect id={feld} title={name} className="w-[5.75rem] schlank:h-9" value={wert} onChange={(e) => onWert(Number(e.target.value))}>
        {wahl.map((n) => <NativeSelectOption key={n} value={n}>{text ? text(n) : `${n} ${kurz}`}</NativeSelectOption>)}
      </NativeSelect>
    </div>
  );
}
