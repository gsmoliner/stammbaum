import { ArrowDown, ArrowUp, Undo2, Unlink } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { alleOrte, EREIGNIS_NAMEN, ereignis, kinderVon, kurzName, partnerIds } from "@/model/abfragen";
import { aendereFamilie, neueId } from "@/model/bearbeiten";
import { leseDatum } from "@/model/datum";
import type { Ereignis, Familie, Person } from "@/model/typen";
import { cn } from "@/lib/utils";
import { useStand } from "@/stand/kontext";

const ARTEN = ["heirat", "scheidung"] as const;

/** Nur einbinden, solange der Dialog offen sein soll; so beginnt er jedes Mal mit dem aktuellen Stand. */
export function FamilieBearbeiten({ familieId, onZu }: { familieId: string; onZu: () => void }) {
  const familie = useStand().baum.familien[familieId];
  return familie ? <Formular familie={familie} onZu={onZu} /> : null;
}

function Formular({ familie, onZu }: { familie: Familie; onZu: () => void }) {
  const { baum, aendere } = useStand();
  const id = useId();
  const partner = partnerIds(familie).flatMap((p) => baum.personen[p] ?? []);
  const [kinder, setzeKinder] = useState(() => kinderVon(baum, familie));
  const [entfernt, setzeEntfernt] = useState<string[]>([]);
  const [notiz, setzeNotiz] = useState(familie.notiz ?? "");
  const [felder, setzeFelder] = useState(() =>
    Object.fromEntries(
      ARTEN.map((art) => [art, { datum: ereignis(familie, art)?.datum?.text ?? "", ort: ereignis(familie, art)?.ort ?? "" }]),
    ) as Record<(typeof ARTEN)[number], { datum: string; ort: string }>,
  );
  const uebrig = partner.length + kinder.length - entfernt.length;

  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog liegt im React-Baum des Formulars „Bearbeiten“; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    const andere = familie.ereignisse.filter((x) => !ARTEN.some((art) => ereignis(familie, art) === x));
    const eigene = ARTEN.flatMap((art): Ereignis[] => {
      const { datum: _d, ort: _o, ...alt } = ereignis(familie, art) ?? { id: neueId("e"), art };
      const datum = leseDatum(felder[art].datum);
      const ort = felder[art].ort.trim();
      // „Geheiratet, Näheres unbekannt“ bleibt erhalten, auch wenn nie etwas eingetragen war.
      const ohneAngaben = ereignis(familie, art) && !_d && !_o;
      return datum || ort || ohneAngaben || Object.keys(alt).length > 2 ? [{ ...alt, ...(datum && { datum }), ...(ort && { ort }) }] : [];
    });
    aendere(entfernt.length ? "Verknüpfung gelöst" : "Gespeichert", (stand, urheber) =>
      aendereFamilie(
        stand,
        familie.id,
        { ereignisse: [...eigene, ...andere], notiz: notiz.trim() || undefined, kinderIds: kinder.map((k) => k.id), entfernt },
        urheber,
      ),
    );
    onZu();
  };

  const schalte = (personId: string) =>
    setzeEntfernt((alt) => (alt.includes(personId) ? alt.filter((x) => x !== personId) : [...alt, personId]));
  const verschiebe = (stelle: number, um: -1 | 1) =>
    setzeKinder((alt) => {
      const neu = [...alt];
      [neu[stelle], neu[stelle + um]] = [neu[stelle + um]!, neu[stelle]!];
      return neu;
    });
  const mitglied = (person: Person, stelle?: number) => {
    const weg = entfernt.includes(person.id);
    const name = kurzName(person);
    return (
      <li key={person.id} className="flex flex-wrap items-center gap-1 py-1.5">
        <div className={cn("min-w-40 flex-1", weg && "line-through")}>
          <PersonenAngaben person={person} zusatz={weg ? "wird gelöst" : undefined} />
        </div>
        {stelle !== undefined && kinder.length > 1 && (
          <>
            <Button type="button" variant="ghost" size="icon" disabled={stelle === 0} aria-label={`${name} nach oben`} onClick={() => verschiebe(stelle, -1)}><ArrowUp /></Button>
            <Button type="button" variant="ghost" size="icon" disabled={stelle === kinder.length - 1} aria-label={`${name} nach unten`} onClick={() => verschiebe(stelle, 1)}><ArrowDown /></Button>
          </>
        )}
        <Button type="button" variant="ghost" className="px-2" aria-label={weg ? `${name} doch behalten` : `Verknüpfung mit ${name} lösen`} onClick={() => schalte(person.id)}>
          {weg ? <Undo2 aria-hidden="true" /> : <Unlink aria-hidden="true" />}
          {weg ? "Behalten" : "Lösen"}
        </Button>
      </li>
    );
  };

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>{partner.map(kurzName).join(" und ") || "Familie"}</DialogTitle>
        <DialogDescription>
          Heirat, Kinder und Notiz. „Lösen“ entfernt nur die Verbindung, die Person bleibt im Stammbaum.
        </DialogDescription>
        <form onSubmit={speichere} noValidate className="grid gap-6">
          <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>
          {partner.length > 1 &&
            ARTEN.map((art) => (
              <fieldset key={art} className="grid min-w-0 gap-4 sm:grid-cols-2">
                <legend className="float-left font-serif text-lg font-semibold sm:col-span-2">{EREIGNIS_NAMEN[art]}</legend>
                <DatumFeld
                  beschriftung="Datum"
                  wert={felder[art].datum}
                  onWert={(datum) => setzeFelder((f) => ({ ...f, [art]: { ...f[art], datum } }))}
                />
                <div className="grid content-start gap-1.5">
                  <Label htmlFor={`${id}-${art}`}>Ort</Label>
                  <Input
                    id={`${id}-${art}`}
                    list={`${id}-orte`}
                    value={felder[art].ort}
                    onChange={(e) => setzeFelder((f) => ({ ...f, [art]: { ...f[art], ort: e.target.value } }))}
                    autoComplete="off"
                  />
                </div>
              </fieldset>
            ))}
          <section aria-labelledby={`${id}-paar`}>
            <h3 id={`${id}-paar`} className="font-serif text-lg font-semibold">{partner.length > 1 ? "Paar" : "Elternteil"}</h3>
            <ul className="divide-y">{partner.map((p) => mitglied(p))}</ul>
          </section>
          {kinder.length > 0 && (
            <section aria-labelledby={`${id}-kinder`}>
              <h3 id={`${id}-kinder`} className="font-serif text-lg font-semibold">Kinder</h3>
              <ul className="divide-y">{kinder.map((k, i) => mitglied(k, i))}</ul>
            </section>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-notiz`}>Notiz zur Familie</Label>
            <Textarea id={`${id}-notiz`} value={notiz} onChange={(e) => setzeNotiz(e.target.value)} />
          </div>
          {entfernt.length > 0 && uebrig < 2 && (
            <p role="status" className="font-medium">
              Damit bleibt keine Verbindung übrig. Heirat und Notiz kommen für 30 Tage in den Papierkorb.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg">Speichern</Button>
            <Button type="button" size="lg" variant="outline" onClick={onZu}>Abbrechen</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
