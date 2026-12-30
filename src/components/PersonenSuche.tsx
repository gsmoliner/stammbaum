import { UserPlus, UsersRound, X } from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Bildnis } from "@/components/Bildnis";
import { PersonAnlegen } from "@/components/PersonAnlegen";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { merke as protokolliere, useAblauf } from "@/lib/nutzung";
import { cn } from "@/lib/utils";
import { namenszusatz } from "@/model/namen";
import { suchePersonen } from "@/model/suche";
import type { Person, Stammbaum } from "@/model/typen";
import { nachAnfangsbuchstaben } from "@/model/uebersicht";
import { schlageVor } from "@/model/vorschlaege";
import { useGemerkt } from "@/stand/weg";
import { StandKontext } from "@/stand/kontext";

/** Mehr Zeilen liest niemand durch; darunter steht, wie viele es insgesamt sind. */
const HOECHSTENS = 12;
const HOECHSTENS_UNPASSEND = 4;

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
  /** Warum jemand nicht in der `auswahl` ist. Ohne den Grund hieße es „Niemand gefunden“, und man trüge die Person doppelt ein. */
  grund?: (person: Person) => string;
  /** Wer fehlt, lässt sich mit dem getippten Namen gleich eintragen und ist danach gewählt. */
  neu?: boolean;
  /** Dasselbe, aber das Eintragen übernimmt das Fenster rundherum. */
  onNeu?: (name: string) => void;
  /** Beim Zurückgehen steht der Suchtext wieder da. */
  merken?: boolean;
}

export function PersonenSuche({ onWahl, auswahl, baum: vorgabe, platzhalter = "Name eingeben …", autoFocus, merken, ohne, stammpersonZuerst, passt, grund, neu, onNeu }: Props) {
  const stand = useContext(StandKontext);
  // Wen ein Gast erst vorgeschlagen hat, der hat noch keine eigene Seite.
  const baum = vorgabe ?? stand?.mitbauen?.echt ?? stand?.baum;
  const [gemerkt, merke] = useGemerkt("suche", "");
  const [text, setzeText] = useState(merken ? gemerkt : "");
  // Beim Zurückgehen stehen auch die Treffer wieder da.
  const [offen, setzeOffen] = useState(!!text);
  const huelle = useRef<HTMLDivElement>(null);
  const feld = useRef<HTMLInputElement>(null);
  const [alle, setzeAlle] = useState(false);
  const sucht = !!text.trim();
  const alleTreffer = useMemo(() => {
    if (!baum) return [];
    const quelle = auswahl ? { ...baum, personen: Object.fromEntries(auswahl.map((p) => [p.id, p])) } : baum;
    return suchePersonen(quelle, text, Infinity);
  }, [baum, auswahl, text]);
  // In einem Fenster steht die Liste gleich da. Auf einer Seite erst beim Hineinklicken, und zwar über dem Inhalt: Der
  // spränge sonst beim Tippen und beim Verlassen des Feldes, und ein Klick darunter ginge daneben.
  const schwebt = !autoFocus;
  const zeigt = !schwebt || offen;
  const treffer = zeigt ? alleTreffer.slice(0, HOECHSTENS) : [];
  const schlaegtVor = !sucht && !!baum && zeigt;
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
  const nichts = sucht && !alleTreffer.length;
  useEffect(() => {
    // Erst nach einer Pause beim Tippen; festgehalten wird nur, dass niemand gefunden wurde.
    const uhr = nichts && setTimeout(() => protokolliere("fehler", "Suche ohne Treffer"), 1200);
    return () => void (uhr && clearTimeout(uhr));
  }, [nichts, text]);

  useEffect(() => {
    if (!schwebt || !offen) return;
    // Nach dem Zurückgehen ist die Liste offen, ohne dass man im Feld steht; dann schließt sie kein Verlassen des Feldes.
    const daneben = (e: PointerEvent) => {
      if (!huelle.current?.contains(e.target as Node)) setzeOffen(false);
    };
    document.addEventListener("pointerdown", daneben);
    return () => document.removeEventListener("pointerdown", daneben);
  }, [schwebt, offen]);

  const suche = (neu: string) => {
    setzeText(neu);
    setzeAlle(false);
    setzeOffen(true);
    if (merken) merke(neu);
  };

  const unpassende = useMemo(() => {
    if (!baum || !auswahl || !sucht) return [];
    const drin = new Set(auswahl.map((p) => p.id));
    return suchePersonen(baum, text, Infinity).filter((p) => !drin.has(p.id)).slice(0, HOECHSTENS_UNPASSEND);
  }, [baum, auswahl, sucht, text]);
  const [legtAn, setzeLegtAn] = useState<string>();
  const kannNeu = !!onNeu || (!!neu && !stand?.gast);
  const beginneNeu = () => {
    setzeOffen(false);
    if (onNeu) onNeu(text.trim());
    else setzeLegtAn(text.trim());
  };

  const zeile = (person: Person, zusatz = namenszusatz(person)) => (
    <CommandItem key={person.id} value={person.id} onSelect={() => { gefunden(); setzeOffen(false); onWahl(person); }}>
      <Bildnis person={person} />
      <PersonenAngaben person={person} zusatz={zusatz} />
    </CommandItem>
  );

  return (
    <>
      {/* Gefiltert wird in suchePersonen, das auch Tippfehler und alte Schreibweisen versteht. */}
      <Command ref={huelle} shouldFilter={false} label="Person suchen"
        className={cn("relative h-auto rounded-xl border border-input bg-card has-[[data-slot=command-input]:focus-visible]:border-ring has-[[data-slot=command-input]:focus-visible]:ring-[3px] has-[[data-slot=command-input]:focus-visible]:ring-ring", schwebt && "overflow-visible *:data-[slot=command-input-wrapper]:border-transparent")}
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget)) return;
          setzeOffen(false);
          setzeAlle(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setzeOffen(false);
          else if (e.key === "ArrowDown") setzeOffen(true);
        }}
      >
        <CommandInput
          ref={feld}
          value={text}
          onValueChange={suche}
          placeholder={platzhalter}
          autoFocus={autoFocus}
          onFocus={() => setzeOffen(true)}
          // Nach der Auswahl oder Esc ist man noch im Feld; ein Klick öffnet die Liste wieder.
          onClick={() => setzeOffen(true)}
          className="text-lg"
          ende={text && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Suche leeren"
              title="Suche leeren"
              className="-mr-2 shrink-0 text-muted-foreground"
              // Das Feld behält den Fokus, sonst klappte am Handy die Tastatur kurz zu.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                suche("");
                feld.current?.focus();
              }}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        />
        <div className={cn(schwebt && zeigt && "absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-input bg-card shadow-lg")}>
          {/* Die Liste bleibt auch leer im Dokument, weil das Suchfeld für Vorleseprogramme auf sie verweist. */}
          <CommandList
            label={sucht ? "Gefundene Personen" : "Vorschläge"}
            className={cn(treffer.length > 0 && "p-1")}
          >
            {treffer.map((person) => zeile(person))}
            {zeigt && unpassende.length > 0 && (
              <CommandGroup heading="Gibt es schon, passt hier aber nicht">
                {unpassende.map((p) => (
                  <CommandItem key={p.id} value={p.id} disabled className="data-[disabled=true]:opacity-100">
                    <Bildnis person={p} />
                    <PersonenAngaben person={p} zusatz={grund?.(p) ?? "Lässt sich hier nicht wählen"} />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {sucht && zeigt && kannNeu && (
              <CommandItem value="neu" onSelect={beginneNeu} className="border-t font-medium">
                <UserPlus aria-hidden="true" className="mx-3 size-5" />
                <span className="min-w-0 wrap-break-word">„{text.trim()}“ neu eintragen</span>
              </CommandItem>
            )}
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
          {sucht && zeigt && (
            <p role="status" className={treffer.length < alleTreffer.length ? "border-t px-4 py-2.5 leading-snug text-muted-foreground" : treffer.length || unpassende.length ? "sr-only" : "px-4 py-5 text-muted-foreground"}>
              {treffer.length < alleTreffer.length
                ? `Die ersten ${treffer.length} von ${alleTreffer.length}. Mit Vor- und Nachname oder Geburtsjahr wird es genauer.`
                : treffer.length
                  ? `${treffer.length} gefunden`
                  : unpassende.length ? "Niemand, der hier passt." : "Niemand gefunden. Vielleicht hilft nur der Vorname oder ein Teil des Namens."}
            </p>
          )}
        </div>
      </Command>
      {legtAn !== undefined && <PersonAnlegen name={legtAn} onZu={() => setzeLegtAn(undefined)} onFertig={onWahl} />}
    </>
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
