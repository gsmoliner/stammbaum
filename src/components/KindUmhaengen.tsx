import { useId, useState, type FormEvent } from "react";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { familienVon, kurzName, paarname, partnerIds, partnerIn } from "@/model/abfragen";
import { andererWort } from "@/model/andererelternteil";
import { haengeUm, type Elternziel } from "@/model/bearbeiten";
import type { Familie, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface Props {
  kindId: string;
  /** Aus welcher Familie; das andere Elternpaar bleibt, wie es ist. */
  familieId: string;
  onZu: () => void;
}

/** Nur einbinden, solange das Fenster offen sein soll. */
export function KindUmhaengen({ kindId, familieId, onZu }: Props) {
  const { baum } = useStand();
  const kind = baum.personen[kindId];
  const familie = baum.familien[familieId];
  return kind && familie ? <Fenster kind={kind} familie={familie} onZu={onZu} /> : null;
}

/** Statt „lösen“: Das Kind bleibt bei dem Elternteil, zu dem es gehört, und verschwindet nicht aus dem Baum. */
function Fenster({ kind, familie, onZu }: { kind: Person; familie: Familie; onZu: () => void }) {
  const { baum, aendere } = useStand();
  const id = useId();
  const [wahl, setzeWahl] = useState("bisher");
  const name = kurzName(kind);
  const eltern = partnerIds(familie).flatMap((p) => baum.personen[p] ?? []);
  const paar = eltern.length > 1;
  const andere = eltern.flatMap((p) => familienVon(baum, p).filter((f) => f.id !== familie.id && partnerIn(baum, f, p) && !partnerIds(f).includes(kind.id)));
  const wege: { wert: string; text: string; hinweis?: string; ziel?: Elternziel; danach: string }[] = [
    { wert: "bisher", text: paar ? paarname(baum, familie.id) : `Nur ${paarname(baum, familie.id)}`, hinweis: "wie bisher", danach: "" },
    ...[...new Map(andere.map((f) => [f.id, f])).values()].map((f) => ({ wert: f.id, text: paarname(baum, f.id), ziel: { familieId: f.id }, danach: `${name} ist jetzt Kind von ${paarname(baum, f.id)}` })),
    ...(paar ? eltern.map((p) => ({ wert: `nur:${p.id}`, text: `Nur ${kurzName(p)}`, hinweis: `${andererWort(p.geschlecht).wer} kannst du danach bei ${kind.vorname || name} eintragen.`, ziel: { nurBei: p.id }, danach: `${name} ist jetzt nur Kind von ${kurzName(p)}` })) : []),
    { wert: "keine", text: paar ? "Keiner von beiden" : `Nicht ${paarname(baum, familie.id)}`, hinweis: `${kind.vorname || name} bleibt im Stammbaum, aber ohne diese Eltern.`, ziel: "keine", danach: "Verknüpfung gelöst" },
  ];
  const gewaehlt = wege.find((w) => w.wert === wahl);
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog liegt im React-Baum des Formulars „Bearbeiten“; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    const ziel = gewaehlt?.ziel;
    if (!ziel) return;
    aendere(gewaehlt.danach, (stand, urheber) => haengeUm(stand, kind.id, familie.id, ziel, urheber));
    onZu();
  };
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogTitle>Wer sind die Eltern von {name}?</DialogTitle>
        <DialogDescription>Es ändert sich nur bei {kind.vorname || name}, Geschwister bleiben, wo sie sind.</DialogDescription>
        <form onSubmit={speichere} noValidate className="grid gap-4">
          <div role="radiogroup" aria-label="Eltern">
            {wege.map((w) => (
              <Label key={w.wert} className="flex min-h-11 items-start gap-3 py-2 text-base leading-snug font-normal">
                <input type="radio" name={`${id}-eltern`} className="mt-0.5 size-5 shrink-0 accent-primary" checked={wahl === w.wert} onChange={() => setzeWahl(w.wert)} />
                <span>
                  <span className="font-medium">{w.text}</span>
                  {w.hinweis && <span className="block text-muted-foreground">{w.hinweis}</span>}
                </span>
              </Label>
            ))}
          </div>
          <FensterKnoepfe wort="Speichern" gesperrt={!gewaehlt?.ziel} onAbbrechen={onZu} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
