import { UsersRound } from "lucide-react";
import { useContext, useEffect, useMemo, useState } from "react";
import { Bildnis } from "@/components/Bildnis";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { merke as protokolliere, useAblauf } from "@/lib/nutzung";
import { cn } from "@/lib/utils";
import { andereNamen } from "@/model/namen";
import { suchePersonen } from "@/model/suche";
import type { Person, Stammbaum } from "@/model/typen";
import { nachAnfangsbuchstaben } from "@/model/uebersicht";
import { schlageVor } from "@/model/vorschlaege";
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
  /** Diese nicht vorschlagen, etwa die gerade gezeigte Person. Beim Tippen findet man sie trotzdem. */
  ohne?: readonly string[];
  /** Die Stammperson steht bei den Vorschlägen ganz oben, sonst nach den zuletzt angesehenen. */
  stammpersonZuerst?: boolean;
  /** Wer als Vorschlag in Frage kommt. */
  passt?: (person: Person) => boolean;
  /** Beim Zurückgehen steht der Suchtext wieder da. */
  merken?: boolean;
}

export function PersonenSuche({ onWahl, auswahl, baum: vorgabe, platzhalter = "Name eingeben …", autoFocus, merken, ohne, stammpersonZuerst, passt }: Props) {
  const stand = useContext(StandKontext);
  // Wen ein Gast erst vorgeschlagen hat, der hat noch keine eigene Seite.
  const baum = vorgabe ?? stand?.mitbauen?.echt ?? stand?.baum;
  const [gemerkt, merke] = useGemerkt("suche", "");
  const [text, setzeText] = useState(merken ? gemerkt : "");
  const [imFeld, setzeImFeld] = useState(false);
  const [alle, setzeAlle] = useState(false);
  const sucht = !!text.trim();
  const treffer = useMemo(() => {
    if (!baum) return [];
    const quelle = auswahl ? { ...baum, personen: Object.fromEntries(auswahl.map((p) => [p.id, p])) } : baum;
    return suchePersonen(quelle, text);
  }, [baum, auswahl, text]);
  // In einem Fenster steht die Liste gleich da. Auf einer Seite erst beim Hineinklicken, und zwar über dem Inhalt: Der
  // spränge sonst beim Verlassen des Feldes, und ein Klick darunter ginge daneben.
  const schlaegtVor = !sucht && !!baum && (autoFocus || imFeld);
  const schwebt = schlaegtVor && !autoFocus;
  // Beim Einlesen gehören die angesehenen Personen noch zum alten Stammbaum.
  const zuletzt = vorgabe ? undefined : stand?.zuletzt;
  const vorschlaege = schlaegtVor && !alle
    ? schlageVor(baum, { zuletzt, ohne, stammpersonZuerst, passt: (p) => (!auswahl || auswahl.some((a) => a.id === p.id)) && (!passt || passt(p)) })
    : [];
  const abschnitte = useMemo(
    () => (schlaegtVor && alle ? nachAnfangsbuchstaben(auswahl ?? Object.values(baum.personen)) : []),
    [schlaegtVor, alle, baum, auswahl],
  );
  const gefunden = useAblauf("Person suchen", sucht);
  const nichts = sucht && !treffer.length;
  useEffect(() => {
    // Erst nach einer Pause beim Tippen; festgehalten wird nur, dass niemand gefunden wurde.
    const uhr = nichts && setTimeout(() => protokolliere("fehler", "Suche ohne Treffer"), 1200);
    return () => void (uhr && clearTimeout(uhr));
  }, [nichts, text]);

  const zeile = (person: Person, zusatz = andereNamen(person)[0]) => (
    <CommandItem key={person.id} value={person.id} onSelect={() => { gefunden(); setzeImFeld(false); onWahl(person); }}>
      <Bildnis person={person} />
      <PersonenAngaben person={person} zusatz={zusatz} />
    </CommandItem>
  );

  return (
    // Gefiltert wird in suchePersonen, das auch Tippfehler und alte Schreibweisen versteht.
    <Command shouldFilter={false} label="Person suchen"
      className={cn("relative h-auto rounded-xl border border-input bg-card", schwebt && "overflow-visible *:data-[slot=command-input-wrapper]:border-transparent")}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        setzeImFeld(false);
        setzeAlle(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setzeImFeld(false);
        else if (e.key === "ArrowDown") setzeImFeld(true);
      }}
    >
      <CommandInput
        value={text}
        onValueChange={(neu) => {
          setzeText(neu);
          setzeAlle(false);
          setzeImFeld(true);
          if (merken) merke(neu);
        }}
        placeholder={platzhalter}
        autoFocus={autoFocus}
        onFocus={() => setzeImFeld(true)}
        // Nach der Auswahl oder Esc ist man noch im Feld; ein Klick öffnet die Liste wieder.
        onClick={() => setzeImFeld(true)}
        className="text-lg"
      />
      {/* Die Liste bleibt auch leer im Dokument, weil das Suchfeld für Vorleseprogramme auf sie verweist. */}
      <CommandList
        label={sucht ? "Gefundene Personen" : "Vorschläge"}
        className={cn(treffer.length > 0 && "p-1", schwebt && "absolute inset-x-0 top-full z-10 mt-1 rounded-xl border border-input bg-card shadow-lg")}
      >
        {treffer.map((person) => zeile(person))}
        {vorschlaege.length > 0 && (
          <CommandGroup>
            {vorschlaege.map((p) => zeile(p, p.id === baum?.meta.stammpersonId ? "Hier beginnt der Stammbaum" : undefined))}
          </CommandGroup>
        )}
        {abschnitte.map(({ buchstabe, personen }) => (
          <CommandGroup key={buchstabe} heading={buchstabe === "?" ? "Ohne Nachnamen" : buchstabe}>
            {personen.map((person) => zeile(person))}
          </CommandGroup>
        ))}
        {schlaegtVor && !alle && (
          // Bleibt beim Rollen unten stehen.
          <CommandItem value="alle" onSelect={() => setzeAlle(true)} className="sticky bottom-0 rounded-none border-t bg-card font-medium">
            <UsersRound aria-hidden="true" className="mx-3 size-5" />
            Alle Personen anzeigen
          </CommandItem>
        )}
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
