import { useEffect, useRef, useState } from "react";
import { Bildnis } from "@/components/Bildnis";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { moeglicheVerwandte } from "@/model/bearbeiten";
import { zeigeDatum } from "@/model/datum";
import { GETIPPT, JEMAND_ANDERES, NEUE_PERSON, PERSON, WEISS_NICHT, type Heiratspartner } from "@/model/namensheirat";
import { suchePersonen } from "@/model/suche";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface Props {
  id: string;
  person: Person;
  partner: Heiratspartner[];
  /** Familie des Partners, eine andere Person, ein neuer Name, „Weiß ich nicht“ oder noch Getipptes ohne Auswahl. */
  wert: string;
  onWert: (wert: string) => void;
  hinweis?: string;
  platzhalter: string;
  className?: string;
}

const hochzeit = ({ heirat }: Heiratspartner) => heirat && `geheiratet${heirat.datum ? ` ${zeigeDatum(heirat.datum)}` : ""}`;

/** „Hochzeit mit wem?“: zuerst die eingetragenen Partner, beim Tippen alle, und wer fehlt, lässt sich gleich neu eintragen. */
export function MitWemFeld({ id, person, partner, wert, onWert, hinweis, platzhalter, className }: Props) {
  const { baum } = useStand();
  const [offen, setzeOffen] = useState(false);
  const [nachOben, setzeNachOben] = useState(false);
  const [feldId, setzeFeldId] = useState<string>();
  const liste = useRef<HTMLDivElement>(null);
  const getippt = wert.startsWith(GETIPPT) ? wert.slice(GETIPPT.length) : undefined;
  const gesucht = getippt?.trim() ?? "";
  const gewaehlt = partner.find((h) => h.familieId === wert);

  const anzeige = getippt
    ?? (gewaehlt ? [kurzName(gewaehlt.partner), hochzeit(gewaehlt)].filter(Boolean).join(" · ")
      : wert.startsWith(PERSON) ? kurzName(baum.personen[wert.slice(PERSON.length)] ?? person)
      : wert.startsWith(NEUE_PERSON) ? `${wert.slice(NEUE_PERSON.length)} · neu`
      : wert === JEMAND_ANDERES ? "Neue Person"
      : wert === WEISS_NICHT ? "Weiß ich nicht" : "");

  const partnerVon = new Map(partner.map((h) => [h.partner.id, h]));
  const waehlbar = offen && gesucht ? [...partner.map((h) => h.partner), ...moeglicheVerwandte(baum, person, "partner")] : [];
  const treffer = suchePersonen({ ...baum, personen: Object.fromEntries(waehlbar.map((p) => [p.id, p])) }, gesucht, 8);
  const personen = gesucht ? treffer : partner.map((h) => h.partner);

  useEffect(() => {
    // Unten auf der Seite läge die Liste sonst hinter der Leiste mit „Speichern“.
    if (offen) liste.current?.scrollIntoView({ block: "nearest" });
  }, [offen, personen.length]);

  const oeffne = (feld: HTMLElement) => {
    if (offen) return;
    // Am unteren Rand schöbe die Liste sonst die ganze Seite hinauf.
    const { top, bottom } = feld.getBoundingClientRect();
    setzeNachOben(window.innerHeight - bottom < 320 && top > 440);
    setzeOffen(true);
  };
  const nimm = (neu: string) => {
    onWert(neu);
    setzeOffen(false);
  };

  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={feldId}>Hochzeit mit wem?</Label>
      <Command
        shouldFilter={false}
        label="Hochzeit mit wem?"
        className="relative h-auto overflow-visible rounded-md border border-input bg-card *:data-[slot=command-input-wrapper]:border-transparent"
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setzeOffen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && offen) {
            e.stopPropagation();
            setzeOffen(false);
          } else if (e.key === "ArrowDown") oeffne(e.currentTarget);
        }}
      >
        <CommandInput
          ref={(feld) => setzeFeldId(feld?.id)}
          value={anzeige}
          placeholder={platzhalter}
          aria-describedby={hinweis && `${id}-hinweis`}
          onInput={(e) => oeffne(e.currentTarget)}
          onValueChange={(neu) => {
            onWert(GETIPPT + neu);
          }}
          onFocus={(e) => {
            // Das Getippte ersetzt so gleich die bisherige Auswahl.
            e.currentTarget.select();
            oeffne(e.currentTarget);
          }}
          onClick={(e) => oeffne(e.currentTarget)}
        />
        <CommandList
          ref={liste}
          label={gesucht ? "Gefundene Personen" : "Partner"}
          className={cn("absolute inset-x-0 z-20 scroll-mb-28 rounded-xl border border-input bg-card p-1 shadow-lg", nachOben ? "bottom-full mb-1" : "top-full mt-1", !offen && "hidden")}
        >
          {offen && (
            <>
              {personen.map((p) => {
                const schon = partnerVon.get(p.id);
                return (
                  <CommandItem key={p.id} value={p.id} onSelect={() => nimm(schon?.familieId ?? PERSON + p.id)}>
                    <Bildnis person={p} />
                    <PersonenAngaben person={p} zusatz={schon && (hochzeit(schon) ?? "schon Partner")} />
                  </CommandItem>
                );
              })}
              {!gesucht && <p className="px-3 py-2 leading-snug text-muted-foreground">Jemand anderer? Tipp den Namen ein.</p>}
              <CommandItem value="neu" className="min-h-11" onSelect={() => nimm(gesucht ? NEUE_PERSON + gesucht : JEMAND_ANDERES)}>
                {gesucht ? `„${gesucht}“ neu hinzufügen` : "Neue Person hinzufügen"}
              </CommandItem>
              <CommandItem value="unbekannt" className="min-h-11" onSelect={() => nimm(WEISS_NICHT)}>Weiß ich nicht</CommandItem>
            </>
          )}
        </CommandList>
      </Command>
      {hinweis && <p id={`${id}-hinweis`} className="leading-snug text-muted-foreground">{hinweis}</p>}
    </div>
  );
}
