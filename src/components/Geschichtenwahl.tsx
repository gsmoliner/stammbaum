import { Check, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Kasten } from "@/components/Kasten";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { kurzName, lebensjahre } from "@/model/abfragen";
import type { Person } from "@/model/typen";

const JE_SEITE = 20;
const anzahl = (n: number) => (n === 1 ? "1 Geschichte" : `${n} Geschichten`);

interface Props {
  /** Alle, deren Geschichte der Link zeigen dürfte. */
  personen: Person[];
  /** Grund, warum man die Geschichte einer Person vorher lesen sollte. */
  vorsicht: ReadonlyMap<string, string>;
  frei: ReadonlySet<string>;
  onFrei: (frei: ReadonlySet<string>) => void;
}

/** Welche Lebensgeschichten Gäste lesen dürfen: einzeln, oder alle auf einmal bis auf die heiklen. */
export function Geschichtenwahl({ personen, vorsicht, frei, onFrei }: Props) {
  const [suche, setzeSuche] = useState("");
  const [frage, setzeFrage] = useState(false);
  const sortiert = useMemo(
    () => [...personen].sort((a, b) => a.nachname.localeCompare(b.nachname, "de") || a.vorname.localeCompare(b.vorname, "de")),
    [personen],
  );
  if (!personen.length) return null;
  const treffer = sortiert.filter((p) => kurzName(p).toLowerCase().includes(suche.trim().toLowerCase()));
  const heikle = treffer.filter((p) => vorsicht.has(p.id));
  const uebrige = treffer.filter((p) => !vorsicht.has(p.id));
  const neue = uebrige.filter((p) => !frei.has(p.id));
  const ungelesen = heikle.filter((p) => !frei.has(p.id)).length;
  const aendere = (ids: string[], an: boolean) => {
    const neu = new Set(frei);
    ids.forEach((id) => (an ? neu.add(id) : neu.delete(id)));
    onFrei(neu);
  };
  const liste = (teil: Person[]) => <Liste key={suche} personen={teil} vorsicht={vorsicht} frei={frei} onSchalte={(id, an) => aendere([id], an)} />;
  const gesucht = suche.trim() ? "Gefundene" : "Alle";

  return (
    <Kasten titel="Lebensgeschichten">
      <p>Eine Geschichte kann auch etwas über Lebende erzählen. Lies sie am besten vor dem Freigeben. Freigegeben: {personen.filter((p) => frei.has(p.id)).length} von {personen.length}.</p>
      <Label htmlFor="geschichten-suche" className="sr-only">Name suchen</Label>
      <Input id="geschichten-suche" className="mt-3" placeholder="Name suchen …" value={suche} onChange={(e) => setzeSuche(e.target.value)} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" disabled={!neue.length} onClick={() => setzeFrage(true)}>{gesucht} auswählen</Button>
        <Button variant="outline" disabled={!treffer.some((p) => frei.has(p.id))} onClick={() => aendere(treffer.map((p) => p.id), false)}>{gesucht} abwählen</Button>
      </div>
      {heikle.length > 0 && (
        <section aria-labelledby="bitte-lesen" className="mt-5 rounded-lg border-2 border-warten-rand bg-warten/50 px-4 py-3">
          <h3 id="bitte-lesen" className="text-xl font-semibold">Bitte erst lesen ({heikle.length})</h3>
          <p>Diese gibst du nur einzeln frei. Tippe auf den Namen, um die Geschichte zu lesen.</p>
          {liste(heikle)}
        </section>
      )}
      {uebrige.length > 0 && <div className="mt-2">{liste(uebrige)}</div>}
      {!treffer.length && <p className="mt-2 text-muted-foreground">Niemand gefunden.</p>}
      <AlertDialog open={frage} onOpenChange={setzeFrage}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{anzahl(neue.length)} freigeben?</AlertDialogTitle>
            <AlertDialogDescription>
              {ungelesen > 0 && `${anzahl(ungelesen)} unter „Bitte erst lesen“ ${ungelesen === 1 ? "bleibt" : "bleiben"} ausgenommen. `}
              Die Prüfung erkennt Spitznamen und Umschreibungen wie „ihre Tochter“ nicht. Gäste sehen die Geschichten erst, wenn du den Link danach erstellst oder aktualisierst.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction onClick={() => aendere(neue.map((p) => p.id), true)}>Auswählen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Kasten>
  );
}

interface GeaenderteProps extends Props {
  /** Freigegebene Fassung je Person. */
  bisher: Readonly<Record<string, string>>;
}

/** Freigegebene Geschichten, die seither geändert wurden: Gäste sehen die neue Fassung erst nach einem Ja. */
export function GeaenderteWahl({ personen, bisher, vorsicht, frei, onFrei }: GeaenderteProps) {
  const [frage, setzeFrage] = useState(false);
  if (!personen.length) return null;
  const schalte = (ids: string[], an: boolean) => {
    const neu = new Set(frei);
    ids.forEach((id) => (an ? neu.add(id) : neu.delete(id)));
    onFrei(neu);
  };
  const offen = personen.filter((p) => !frei.has(p.id));
  const alle = offen.filter((p) => !vorsicht.has(p.id));
  const ausgenommen = offen.length - alle.length;
  return (
    <section aria-labelledby="geaenderte" className="mt-6 rounded-xl border-2 border-warten-rand bg-warten/50 p-5">
      <h2 id="geaenderte" className="text-2xl font-semibold">Geänderte Lebensgeschichten</h2>
      <p>Gäste sehen noch die frühere Fassung. Tippe auf einen Namen, lies die neue und gib sie frei. Tippe danach unten auf „Änderungen übernehmen“.</p>
      {personen.length > 1 && (
        <Button variant="outline" className="mt-3 border-input bg-card" disabled={!alle.length} onClick={() => setzeFrage(true)}>Alle neuen Fassungen freigeben</Button>
      )}
      <ul className="mt-2 divide-y">
        {personen.map((p) => {
          const an = frei.has(p.id);
          return (
            <li key={p.id} className="py-1">
              <details>
                <summary className="min-h-11 cursor-pointer py-2.5 leading-snug outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
                  {kurzName(p)} <span className="text-muted-foreground">({lebensjahre(p)})</span>
                  <span className={cn("block pl-4", an ? "font-medium text-primary" : "text-muted-foreground")}>{an ? "Neue Fassung ausgewählt" : "Gäste sehen die frühere Fassung"}</span>
                  {vorsicht.has(p.id) && <span className="block pl-4">Bitte erst lesen: {vorsicht.get(p.id)}</span>}
                </summary>
                <h3 className="font-semibold">Neu</h3>
                <p className="font-serif leading-relaxed whitespace-pre-line wrap-break-word">{p.notiz}</p>
                <Button variant={an ? "secondary" : "outline"} className={cn("mt-2 mb-4", !an && "border-input bg-card")} data-knopf={an ? "Doch nicht freigeben" : "Für Gäste freigeben"} onClick={() => schalte([p.id], !an)}>
                  {an ? <Undo2 aria-hidden="true" /> : <Check aria-hidden="true" />}
                  {an ? "Doch nicht freigeben" : "Für Gäste freigeben"}<span className="sr-only">: neue Fassung von {kurzName(p)}</span>
                </Button>
                <h3 className="font-semibold">Bisher für Gäste</h3>
                <p className="mb-3 font-serif leading-relaxed whitespace-pre-line wrap-break-word">{bisher[p.id]}</p>
              </details>
            </li>
          );
        })}
      </ul>
      <AlertDialog open={frage} onOpenChange={setzeFrage}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{alle.length === 1 ? "1 neue Fassung" : `${alle.length} neue Fassungen`} freigeben?</AlertDialogTitle>
            <AlertDialogDescription>
              {ausgenommen > 0 && `${anzahl(ausgenommen)} mit „Bitte erst lesen“ ${ausgenommen === 1 ? "bleibt" : "bleiben"} ausgenommen. `}
              Eine Geschichte kann auch etwas über Lebende erzählen. Gäste sehen die neuen Fassungen erst, wenn du unten auf „Änderungen übernehmen“ tippst.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction onClick={() => schalte(alle.map((p) => p.id), true)}>Freigeben</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

interface ListeProps {
  personen: Person[];
  vorsicht: ReadonlyMap<string, string>;
  frei: ReadonlySet<string>;
  onSchalte: (id: string, an: boolean) => void;
}

function Liste({ personen, vorsicht, frei, onSchalte }: ListeProps) {
  const [mehr, setzeMehr] = useState(1);
  return (
    <>
      <ul className="divide-y">
        {personen.slice(0, mehr * JE_SEITE).map((p) => (
          <li key={p.id} className="flex items-start gap-3 py-1">
            <details className="min-w-0 flex-1">
              <summary className="min-h-11 cursor-pointer py-2.5 leading-snug outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
                {kurzName(p)} <span className="text-muted-foreground">({lebensjahre(p)})</span>
                {vorsicht.has(p.id) && <span className="block pl-4">{vorsicht.get(p.id)}</span>}
              </summary>
              <p className="mb-3 font-serif leading-relaxed whitespace-pre-line wrap-break-word">{p.notiz}</p>
            </details>
            <span className="flex min-h-11 items-center">
              <Switch aria-label={`Geschichte von ${kurzName(p)} freigeben`} checked={frei.has(p.id)} onCheckedChange={(an) => onSchalte(p.id, an)} />
            </span>
          </li>
        ))}
      </ul>
      {personen.length > mehr * JE_SEITE && <Button variant="outline" className="mt-2 bg-card" onClick={() => setzeMehr(mehr + 1)}>Weitere anzeigen</Button>}
    </>
  );
}
