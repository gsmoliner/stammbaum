import { useContext, useEffect, useMemo, useState } from "react";
import { Bildnis } from "@/components/Bildnis";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { merke as protokolliere, useAblauf } from "@/lib/nutzung";
import { andereNamen } from "@/model/namen";
import { suchePersonen } from "@/model/suche";
import type { Person, Stammbaum } from "@/model/typen";
import { useGemerkt } from "@/stand/weg";
import { StandKontext } from "@/stand/kontext";

interface Props {
  onWahl: (person: Person) => void;
  /** Nur diese Personen anbieten, z. B. beim Verknüpfen. */
  auswahl?: Person[];
  /** Beim Einlesen gibt es noch keinen geöffneten Stammbaum; dann hier mitgeben. */
  baum?: Stammbaum;
  platzhalter?: string;
  autoFocus?: boolean;
  /** Beim Zurückgehen steht der Suchtext wieder da. */
  merken?: boolean;
}

export function PersonenSuche({ onWahl, auswahl, baum: vorgabe, platzhalter = "Name eingeben …", autoFocus, merken }: Props) {
  const stand = useContext(StandKontext);
  const baum = vorgabe ?? stand?.baum;
  const [gemerkt, merke] = useGemerkt("suche", "");
  const [text, setzeText] = useState(merken ? gemerkt : "");
  const treffer = useMemo(() => {
    if (!baum) return [];
    const quelle = auswahl ? { ...baum, personen: Object.fromEntries(auswahl.map((p) => [p.id, p])) } : baum;
    return suchePersonen(quelle, text);
  }, [baum, auswahl, text]);
  const sucht = !!text.trim();
  const gefunden = useAblauf("Person suchen", sucht);
  const nichts = sucht && !treffer.length;
  useEffect(() => {
    // Erst nach einer Pause beim Tippen; festgehalten wird nur, dass niemand gefunden wurde.
    const uhr = nichts && setTimeout(() => protokolliere("fehler", "Suche ohne Treffer"), 1200);
    return () => void (uhr && clearTimeout(uhr));
  }, [nichts, text]);

  return (
    // Gefiltert wird in suchePersonen, das auch Tippfehler und alte Schreibweisen versteht.
    <Command shouldFilter={false} label="Person suchen" className="h-auto rounded-xl border border-input bg-card">
      <CommandInput
        value={text}
        onValueChange={(neu) => {
          setzeText(neu);
          if (merken) merke(neu);
        }}
        placeholder={platzhalter}
        autoFocus={autoFocus}
        className="text-lg"
      />
      {/* Die Liste bleibt auch leer im Dokument, weil das Suchfeld für Vorleseprogramme auf sie verweist. */}
      <CommandList label="Gefundene Personen" className={treffer.length ? "p-1" : undefined}>
        {treffer.map((person) => (
          <CommandItem key={person.id} value={person.id} onSelect={() => { gefunden(); onWahl(person); }}>
            <Bildnis person={person} />
            <PersonenAngaben person={person} zusatz={andereNamen(person)[0]} />
          </CommandItem>
        ))}
      </CommandList>
      {text.trim() && (
        <p role="status" className={treffer.length ? "sr-only" : "px-4 py-5 text-muted-foreground"}>
          {treffer.length
            ? `${treffer.length} gefunden`
            : "Niemand gefunden. Vielleicht hilft nur der Vorname oder ein Teil des Namens."}
        </p>
      )}
    </Command>
  );
}

interface DialogProps extends Props {
  titel: string;
  hinweis: string;
  offen: boolean;
  onOffen: (offen: boolean) => void;
}

export function SuchDialog({ titel, hinweis, offen, onOffen, onWahl, ...rest }: DialogProps) {
  return (
    <Dialog open={offen} onOpenChange={onOffen}>
      {/* Oben verankert, damit die Liste unter dem Feld wächst und am Handy nicht hinter der Tastatur liegt. */}
      <DialogContent className="top-4 translate-y-0 sm:top-[12dvh] sm:max-w-2xl">
        <DialogTitle>{titel}</DialogTitle>
        <DialogDescription>{hinweis}</DialogDescription>
        <PersonenSuche
          {...rest}
          autoFocus
          onWahl={(person) => {
            onOffen(false);
            onWahl(person);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
