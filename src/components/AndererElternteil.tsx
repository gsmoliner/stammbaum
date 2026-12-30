import { Plus } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { HeiratFragen } from "@/components/HeiratAngaben";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { PersonenSuche } from "@/components/PersonenSuche";
import { SchonDa } from "@/components/SchonDa";
import { Wahlreihe } from "@/components/Wahlreihe";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { kurzName } from "@/model/abfragen";
import { andererWort, anderesGeschlecht, familienname, JEMAND_ANDERER, type AndererWert } from "@/model/andererelternteil";
import { moeglicheVerwandte } from "@/model/bearbeiten";
import { teileName } from "@/model/namensheirat";
import { aehnlichWie } from "@/model/nochjemand";
import type { Familie, Person, Stammbaum } from "@/model/typen";
import { grundWarumNicht } from "@/model/zusammengehoerig";
import { useStand } from "@/stand/kontext";

/** Offen statt in einer Auswahlliste: Dass es auch jemand anderer sein kann, soll man sehen, ohne danach zu suchen. */
export function MitWemWahl({ person, baum, familien, wahl, onWahl, fehlerId }: { person: Person; baum: Stammbaum; familien: Familie[]; wahl?: string; onWahl: (wahl: string) => void; fehlerId?: string }) {
  return (
    <Wahlreihe
      frage={`Mit wem hat ${kurzName(person)} dieses Kind?`} fehlerId={fehlerId} wert={wahl} onWert={onWahl}
      wahl={[...familien.map((f) => [f.id, familienname(baum, f, person)] as const), [JEMAND_ANDERER, "Jemand anderer"] as const]}
    />
  );
}

/** Steht noch kein Partner da, bleibt die Frage zu: Ein Kind soll in Sekunden eingetragen sein. */
export function AndererElternteilKlappe({ offen, onAuf, children }: { offen: boolean; onAuf: () => void; children: ReactNode }) {
  if (offen) return children;
  return (
    <Button type="button" variant="ghost" className="-ml-2 justify-self-start px-2 text-primary has-[>svg]:px-2" onClick={onAuf}>
      <Plus aria-hidden="true" />
      Anderen Elternteil angeben
    </Button>
  );
}

/** Name des anderen Elternteils, gleich beim Kind mit einzutragen. Alles freiwillig. */
export function AndererElternteil({ person, wert, onWert, nurNeu }: { person: Person; wert: AndererWert; onWert: (neu: AndererWert) => void; /** Gäste schicken einen Vorschlag; ob es die Person schon gibt, prüft der Eigentümer. */ nurNeu?: boolean }) {
  const { baum } = useStand();
  const id = useId();
  const [sucht, setzeSucht] = useState(false);
  const worte = andererWort(person.geschlecht);
  const auswahl = useMemo(() => (nurNeu ? [] : moeglicheVerwandte(baum, person, "partner")), [baum, person, nurNeu]);
  const { vorname, nachname } = wert;
  const schonDa = useMemo(
    () => (!nurNeu && vorname.trim() && nachname.trim() ? aehnlichWie(baum, { vorname, nachname, geburt: "", geschlecht: anderesGeschlecht(person.geschlecht) }, person.id).slice(0, 3) : []),
    [baum, person, vorname, nachname, nurNeu],
  );
  const nimm = (p: Person | undefined) => {
    setzeSucht(false);
    // Datum und Namen galten der Hochzeit mit der bisher Gewählten.
    onWert({ ...wert, person: p, heirat: { verheiratet: "nein" } });
  };
  const andere = wert.person ?? (vorname.trim() || nachname.trim() ? { vorname, nachname } : undefined);
  return (
    <div className="grid min-w-0 gap-3 rounded-lg border bg-card p-3">
      {wert.person ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PersonenAngaben person={wert.person} />
          <Button type="button" variant="ghost" onClick={() => nimm(undefined)}>Andere Person wählen</Button>
        </div>
      ) : sucht ? (
        <>
          <PersonenSuche
            auswahl={auswahl} onWahl={nimm} autoFocus platzhalter="Schon eingetragene Person suchen …"
            grund={(p) => grundWarumNicht(baum, person, "partner", p)}
            onNeu={(name) => { setzeSucht(false); onWert({ ...wert, person: undefined, ...teileName(name) }); }}
          />
          <Button type="button" variant="ghost" className="justify-self-start" onClick={() => setzeSucht(false)}>Stattdessen Namen eingeben</Button>
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["vorname", "nachname"] as const).map((feld) => (
              <div key={feld} className="grid gap-1.5">
                <Label htmlFor={`${id}-${feld}`}>{worte[feld]}</Label>
                <Input id={`${id}-${feld}`} value={wert[feld]} onChange={(e) => onWert({ ...wert, [feld]: e.target.value })} autoComplete="off" aria-describedby={`${id}-hinweis`} />
              </div>
            ))}
          </div>
          <SchonDa personen={schonDa} waehlbar={auswahl} onWahl={nimm} sonst="Ist es jemand anderer, mach einfach weiter." />
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p id={`${id}-hinweis`} className="min-w-[min(13rem,100%)] flex-1 leading-snug text-muted-foreground">Nicht bekannt? Lass die Felder leer. {worte.wer} kannst du später beim Kind eintragen.</p>
            {auswahl.length > 0 && <Button type="button" variant="ghost" className="px-2 text-primary" onClick={() => setzeSucht(true)}>Ist schon eingetragen</Button>}
          </div>
        </>
      )}
      {andere && <HeiratFragen paar={[person, andere]} wert={wert.heirat} onWert={(heirat) => onWert({ ...wert, heirat })} />}
    </div>
  );
}
