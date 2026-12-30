import { ArrowDown, ArrowUp, Pencil, Undo2, Unlink } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { PersonenAngaben } from "@/components/PersonenZeile";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useFensterschutz } from "@/lib/fensterschutz";
import { ereignis, kinderVon, kurzName, partnerIds, weitereKinderVon } from "@/model/abfragen";
import { aendereFamilie } from "@/model/bearbeiten";
import type { Familie, Person } from "@/model/typen";
import { cn } from "@/lib/utils";
import { useStand } from "@/stand/kontext";

/** Jedes Fenster hat nur ein Thema, damit der Knopf davor sagt, was kommt. */
export type Familienthema = "kinder" | "notiz" | "loesen";

const HINWEIS: Record<Familienthema, string> = {
  kinder: "In dieser Reihenfolge stehen die Kinder im Stammbaum.",
  notiz: "Sie steht bei diesem Paar auf der Personenseite.",
  loesen: "Wer gehört hier nicht dazu? Es ändert sich nur die Verbindung, die Person bleibt im Stammbaum.",
};

interface Props {
  familieId: string;
  thema: Familienthema;
  onZu: () => void;
  /** Gemeint war eine Scheidung, nicht das Lösen. */
  onGeschieden: () => void;
  /** Das Kind gehört zu anderen Eltern. */
  onKind: (kindId: string) => void;
}

/** Nur einbinden, solange der Dialog offen sein soll; so beginnt er jedes Mal mit dem aktuellen Stand. */
export function FamilieBearbeiten({ familieId, ...rest }: Props) {
  const familie = useStand().baum.familien[familieId];
  return familie ? <Formular familie={familie} {...rest} /> : null;
}

/** Eigener Baustein, weil der Schutz vor dem Schließen erst innerhalb des Fensters gilt. */
function ElternAendern({ name, onKlick }: { name: string; onKlick: () => void }) {
  const schuetze = useFensterschutz();
  return (
    <Button type="button" variant="ghost" className="px-2 text-primary" data-knopf="Eltern ändern" aria-label={`Eltern ändern bei ${name}`} onClick={() => schuetze(onKlick)}>
      <Pencil aria-hidden="true" />
      Eltern ändern
    </Button>
  );
}

function Formular({ familie, thema, onZu, onGeschieden, onKind }: { familie: Familie } & Omit<Props, "familieId">) {
  const { baum, aendere } = useStand();
  const id = useId();
  const partner = partnerIds(familie).flatMap((p) => baum.personen[p] ?? []);
  const [kinder, setzeKinder] = useState(() => kinderVon(baum, familie));
  // Diese Familie ist ihr zweites Elternpaar; die Reihenfolge der Geschwister gilt nur beim ersten.
  const zweitkinder = weitereKinderVon(baum, familie);
  const [entfernt, setzeEntfernt] = useState<string[]>([]);
  const [notiz, setzeNotiz] = useState(familie.notiz ?? "");
  /** Bei wem gerade gefragt wird, ob „Geschieden“ gemeint ist. */
  const [frage, setzeFrage] = useState<string>();
  const geaendert = entfernt.length > 0 || kinder.map((k) => k.id).join() !== kinderVon(baum, familie).map((k) => k.id).join();
  const uebrig = partner.length + kinder.length + zweitkinder.length - entfernt.length;

  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog liegt im React-Baum des Formulars „Bearbeiten“; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    aendere(entfernt.length ? "Verknüpfung gelöst" : "Gespeichert", (stand, urheber) => {
      // Ereignisse und Notiz vom aktuellen Stand: Ein anderes Gerät kann inzwischen etwas eingetragen haben.
      const jetzt = stand.familien[familie.id];
      if (!jetzt) return stand;
      return aendereFamilie(
        stand,
        familie.id,
        { ereignisse: jetzt.ereignisse, notiz: thema === "notiz" ? notiz.trim() || undefined : jetzt.notiz, kinderIds: thema === "kinder" ? kinder.map((k) => k.id) : jetzt.kinderIds, entfernt },
        urheber,
      );
    });
    onZu();
  };

  const schalte = (personId: string) =>
    setzeEntfernt((alt) => (alt.includes(personId) ? alt.filter((x) => x !== personId) : [...alt, personId]));
  /** Wer ein Paar löst, meint oft eine Scheidung. */
  const loese = (personId: string) => {
    const paar = partner.length === 2 && partner.some((p) => p.id === personId);
    if (paar && !entfernt.includes(personId) && !ereignis(familie, "scheidung")) setzeFrage(personId);
    else schalte(personId);
  };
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
        <div className={cn("min-w-[min(10rem,100%)] flex-1", weg && "line-through")}>
          <PersonenAngaben person={person} zusatz={weg ? "wird gelöst" : undefined} />
        </div>
        {stelle !== undefined ? (
          <>
            <Button type="button" variant="ghost" size="icon" disabled={stelle === 0} aria-label={`${name} nach oben`} onClick={() => verschiebe(stelle, -1)}><ArrowUp /></Button>
            <Button type="button" variant="ghost" size="icon" disabled={stelle === kinder.length - 1} aria-label={`${name} nach unten`} onClick={() => verschiebe(stelle, 1)}><ArrowDown /></Button>
          </>
        ) : <Button type="button" variant="ghost" className="px-2" aria-label={weg ? `${name} doch behalten` : `Verknüpfung mit ${name} lösen`} onClick={() => loese(person.id)}>
          {weg ? <Undo2 aria-hidden="true" /> : <Unlink aria-hidden="true" />}
          {weg ? "Behalten" : "Lösen"}
        </Button>}
      </li>
    );
  };

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>{partner.map(kurzName).join(" und ") || "Familie"}</DialogTitle>
        <DialogDescription>
          {HINWEIS[thema]}
        </DialogDescription>
        <form onSubmit={speichere} noValidate data-geaendert={geaendert ? "" : undefined} className="grid gap-6">
          {thema === "loesen" && <section aria-labelledby={`${id}-paar`}>
            <h3 id={`${id}-paar`} className="font-serif text-lg font-semibold">{partner.length > 1 ? "Paar" : "Elternteil"}</h3>
            <ul className="divide-y">{partner.map((p) => mitglied(p))}</ul>
          </section>}
          {thema === "kinder" && <ul className="divide-y">{kinder.map((k, i) => mitglied(k, i))}</ul>}
          {thema === "loesen" && kinder.length + zweitkinder.length > 0 && (
            <section aria-labelledby={`${id}-kinder`}>
              <h3 id={`${id}-kinder`} className="font-serif text-lg font-semibold">Kinder</h3>
              <ul className="divide-y">{[...kinder, ...zweitkinder].map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-1 py-1.5">
                  <div className="min-w-[min(10rem,100%)] flex-1"><PersonenAngaben person={k} /></div>
                  <ElternAendern name={kurzName(k)} onKlick={() => onKind(k.id)} />
                </li>
              ))}</ul>
            </section>
          )}
          {thema === "notiz" && <div className="grid gap-1.5">
            <Label htmlFor={`${id}-notiz`}>Notiz zur Familie</Label>
            <Textarea id={`${id}-notiz`} value={notiz} onChange={(e) => setzeNotiz(e.target.value)} />
          </div>}
          {entfernt.length > 0 && uebrig < 2 && (
            <p role="status" className="font-medium">
              Damit bleibt keine Verbindung übrig. Hochzeit und Notiz kommen für 30 Tage in den Papierkorb.
            </p>
          )}
          {thema === "loesen"
            ? <FensterKnoepfe wort="Verbindung lösen" loeschend gesperrt={!entfernt.length} onAbbrechen={onZu} />
            : <FensterKnoepfe wort="Speichern" onAbbrechen={onZu} />}
        </form>
        <AlertDialog open={!!frage} onOpenChange={(offen) => !offen && setzeFrage(undefined)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Sind die beiden geschieden?</AlertDialogTitle>
              <AlertDialogDescription>
                Dann trag das ein, und sie bleiben als früheres Paar im Stammbaum. Lösen ist nur für Personen gedacht, die irrtümlich hier stehen.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction variant="outline" onClick={() => schalte(frage!)}>Steht irrtümlich hier</AlertDialogAction>
              <AlertDialogAction onClick={onGeschieden}>Als geschieden eintragen</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
