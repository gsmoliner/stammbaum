import { Fragment, useId, useMemo, useState, type FormEvent } from "react";
import { MitWemWahl } from "@/components/AndererElternteil";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { PersonenSuche } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { familienVon, kurzName, nachkommenIds, paarname, partnerIds, partnerIn } from "@/model/abfragen";
import { andererWort, JEMAND_ANDERER } from "@/model/andererelternteil";
import { haengeUm, speicherePerson, type Elternziel } from "@/model/bearbeiten";
import { ergaebeKreis } from "@/model/kreise";
import type { Familie, Person } from "@/model/typen";
import { grundWarumNicht } from "@/model/zusammengehoerig";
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
  const geht = (f: Familie) => f.id !== familie.id && !ergaebeKreis(baum, partnerIds(f), [kind.id]);
  const andere = eltern.flatMap((p) => familienVon(baum, p).filter((f) => partnerIn(baum, f, p) && geht(f)));
  // Ganz andere Eltern, etwa wenn das Kind beim falschen Bruder steht: zuerst einer, dann mit wem.
  const [neuer, setzeNeuer] = useState<Person>();
  /** Noch nicht im Stammbaum: der getippte Name, solange das Fenster dafür offen ist. */
  const [neuerName, setzeNeuerName] = useState<string>();
  const [mitWem, setzeMitWem] = useState<string>();
  const waehlbar = useMemo(() => {
    const gesperrt = new Set([kind.id, ...nachkommenIds(baum, kind.id), ...partnerIds(familie)]);
    return Object.values(baum.personen).filter((p) => !gesperrt.has(p.id));
  }, [baum, kind.id, familie]);
  const familienDort = neuer ? familienVon(baum, neuer).filter(geht) : [];
  const nimm = (p: Person | undefined) => {
    setzeNeuer(p);
    const dort = p ? familienVon(baum, p).filter(geht) : [];
    // Wie beim Hinzufügen eines Kindes: Unter mehreren träfe eine Vorauswahl zu oft den Falschen.
    setzeMitWem(!p || dort.length > 1 ? undefined : (dort[0]?.id ?? JEMAND_ANDERER));
  };
  const neuesZiel: Elternziel | undefined = !neuer || !mitWem ? undefined : mitWem === JEMAND_ANDERER ? { nurBei: neuer.id } : { familieId: mitWem };
  const wege: { wert: string; text: string; hinweis?: string; ziel?: Elternziel; danach: string }[] = [
    { wert: "bisher", text: paar ? paarname(baum, familie.id) : `Nur ${paarname(baum, familie.id)}`, hinweis: "wie bisher", danach: "" },
    ...[...new Map(andere.map((f) => [f.id, f])).values()].map((f) => ({ wert: f.id, text: paarname(baum, f.id), ziel: { familieId: f.id }, danach: `${name} ist jetzt Kind von ${paarname(baum, f.id)}` })),
    ...(paar ? eltern.map((p) => ({ wert: `nur:${p.id}`, text: `Nur ${kurzName(p)}`, hinweis: `${andererWort(p.geschlecht).wer} kannst du danach bei ${kind.vorname || name} eintragen.`, ziel: { nurBei: p.id }, danach: `${name} ist jetzt nur Kind von ${kurzName(p)}` })) : []),
    { wert: "andere", text: "Andere Eltern wählen …", ziel: neuesZiel, danach: neuesZiel ? `${name} ist jetzt ${"familieId" in neuesZiel ? `Kind von ${paarname(baum, neuesZiel.familieId)}` : `nur Kind von ${kurzName(neuer!)}`}` : "" },
    { wert: "keine", text: paar ? "Keiner von beiden" : `Nicht ${paarname(baum, familie.id)}`, hinweis: `${kind.vorname || name} bleibt im Stammbaum, aber ohne diese Eltern.`, ziel: "keine", danach: "Verknüpfung gelöst" },
  ];
  const gewaehlt = wege.find((w) => w.wert === wahl);
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog liegt im React-Baum des Formulars „Bearbeiten“; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    const ziel = gewaehlt?.ziel;
    if (!ziel) return;
    aendere(gewaehlt.danach, (stand, urheber) => {
      // Wer hier erst eingetragen wurde, kommt mit demselben Klick in den Stammbaum.
      const mitNeuem = wahl === "andere" && neuer && !stand.personen[neuer.id] ? speicherePerson(stand, neuer, urheber) : stand;
      return haengeUm(mitNeuem, kind.id, familie.id, ziel, urheber);
    });
    onZu();
  };
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogTitle>Wer sind die Eltern von {name}?</DialogTitle>
        <DialogDescription>Es ändert sich nur bei {kind.vorname || name}, Geschwister bleiben, wo sie sind.</DialogDescription>
        <form onSubmit={speichere} noValidate data-geaendert={wahl === "andere" && neuer ? "" : undefined} className="grid min-w-0 gap-4">
          <div role="radiogroup" aria-label="Eltern">
            {wege.map((w) => (
              <Fragment key={w.wert}>
                <Label className="flex min-h-11 items-start gap-3 py-2 text-base leading-snug font-normal">
                  <input type="radio" name={`${id}-eltern`} className="mt-0.5 size-5 shrink-0 accent-primary" checked={wahl === w.wert} onChange={() => setzeWahl(w.wert)} />
                  <span>
                    <span className="font-medium">{w.text}</span>
                    {w.hinweis && <span className="block text-muted-foreground">{w.hinweis}</span>}
                  </span>
                </Label>
                {w.wert === "andere" && wahl === "andere" && (
                  <div className="mb-2 grid min-w-0 gap-3 rounded-lg border bg-card p-3">
                    {neuer ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <PersonenAngaben person={neuer} />
                          <Button type="button" variant="ghost" onClick={() => nimm(undefined)}>Andere Person wählen</Button>
                        </div>
                        {familienDort.length > 0 && <MitWemWahl person={neuer} baum={baum} familien={familienDort} wahl={mitWem} onWahl={setzeMitWem} />}
                        {mitWem === JEMAND_ANDERER && <p className="leading-snug text-muted-foreground">{andererWort(neuer.geschlecht).wer} kannst du danach bei {kind.vorname || name} eintragen.</p>}
                      </>
                    ) : (
                      <>
                        <p className="leading-snug">Such zuerst die Mutter oder den Vater. Wer noch fehlt, lässt sich gleich neu eintragen.</p>
                        <PersonenSuche auswahl={waehlbar} onWahl={nimm} autoFocus platzhalter="Mutter oder Vater suchen …" grund={(p) => grundWarumNicht(baum, kind, "elternteil", p)} onNeu={setzeNeuerName} />
                      </>
                    )}
                  </div>
                )}
              </Fragment>
            ))}
          </div>
          <FensterKnoepfe wort="Speichern" gesperrt={!gewaehlt?.ziel} onAbbrechen={onZu} />
        </form>
        {neuerName !== undefined && <PersonHinzufuegen entwurf name={neuerName} onZu={() => setzeNeuerName(undefined)} onFertig={nimm} />}
      </DialogContent>
    </Dialog>
  );
}
