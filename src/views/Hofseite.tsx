import { Check, Pencil, Plus, Trash2, Undo2, UserRound } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Fotoleiste } from "@/components/Fotoleiste";
import { Farblegende, Hofband, Jahreslinien } from "@/components/Hofband";
import { BesitzerDialog, HofDialog } from "@/components/HofDialoge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { abschnittsfarbe, useBreite, zeitachse } from "@/lib/hofband";
import { cn } from "@/lib/utils";
import { familienVon, kurzName, lebensjahre, partnerIn } from "@/model/abfragen";
import { neueId } from "@/model/bearbeiten";
import { aendereHof, alleHoefe, alsEintrag, familienname, farbenAmHof, farbenFuer, hofadresse, hofansicht, loescheHof, speichereBesitzer, verbindungen, type Abschnitt } from "@/model/hoefe";
import type { Besitzer } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Ein Hof: das Band über die Zeit, wer ihn hatte, Lage, Besitz und Fotos. */
export function Hofseite() {
  const { name = "" } = useParams();
  return <Seite key={name} name={name} />;
}

function Seite({ name }: { name: string }) {
  const { baum, aendere } = useStand();
  const navigiere = useNavigate();
  const [suche, setzeSuche] = useSearchParams();
  const { ref, breite, schrift } = useBreite();
  const [dialog, setzeDialog] = useState<{ abschnitt?: Abschnitt; vorlage: Besitzer } | "hof" | "loeschen">();
  const { ansicht, farben, linien, alle } = useMemo(() => {
    const alle = alleHoefe(baum);
    const ansicht = alle.find((h) => h.name === name) ?? hofansicht(baum, name);
    return { alle, ansicht, farben: farbenAmHof(farbenFuer(alle), ansicht), linien: verbindungen(baum, alle).filter((l) => l.von === name || l.nach === name) };
  }, [baum, name]);
  const { hof, abschnitte, weitere } = ansicht;

  if (!hof && !abschnitte.length && !weitere.length) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-14 flach:py-4">
        <h1 className="text-3xl font-semibold">Diesen Hof gibt es nicht mehr</h1>
        <Button asChild className="mt-6"><Link to="/hoefe">Zu allen Höfen</Link></Button>
      </div>
    );
  }

  const gewaehlt = abschnitte.find((a) => a.schluessel === suche.get("wer")) ?? abschnitte.find((a) => a.person);
  const waehle = (schluessel: string | undefined) => setzeSuche(schluessel ? { wer: schluessel } : {}, { replace: true, preventScrollReset: true });
  const achse = zeitachse([ansicht]);
  const namen = (f: string) => familienname(alle, f);
  const ausgeblendet = (hof?.keineBesitzer ?? []).filter((id) => baum.personen[id]?.vulgoname === name);
  const bestaetige = (a: Abschnitt) => {
    const eintrag = alsEintrag(a);
    aendere(`${a.name} am Hof ${name} bestätigt`, (stand, urheber) => speichereBesitzer(stand, name, eintrag, urheber));
    waehle(eintrag.id);
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 lg:py-12 flach:py-4 kompakt:py-5">
      <header className="flex flex-wrap items-start gap-4">
        <div className="min-w-[min(100%,16rem)] flex-1">
          <h1 className="text-3xl font-semibold wrap-break-word sm:text-4xl">{name}</h1>
          <p className="mt-1 text-lg text-muted-foreground">{[hof?.art, ansicht.lage].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setzeDialog("hof")}><Pencil aria-hidden="true" />Bearbeiten</Button>
          <Button asChild variant="outline" className="border-input bg-card"><Link to="/hoefe">Zu allen Höfen</Link></Button>
        </div>
      </header>

      {achse && (
        <div className="mt-6 rounded-xl border bg-card p-3 shadow-sm sm:p-6">
          <div ref={ref} className="relative mb-9 py-2">
            {breite > 0 && (
              <>
                <Jahreslinien achse={achse} breite={breite} />
                <Hofband hof={ansicht} achse={achse} farben={farben} breite={breite} schrift={schrift} gewaehlt={gewaehlt?.schluessel} onWahl={(a) => waehle(a.schluessel)} />
              </>
            )}
          </div>
          <Farblegende farben={farben} namen={namen} uebrige={abschnitte.some((a) => a.familie && !farben.has(a.familie))} />
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <Kasten titel="Wer hatte den Hof?">
          {abschnitte.length === 0 && <p className="text-muted-foreground">Noch niemand eingetragen.</p>}
          <ol>
            {abschnitte.map((a, i) => (
              <Zeile
                key={a.schluessel}
                abschnitt={a}
                letzte={i === abschnitte.length - 1}
                gewaehlt={a === gewaehlt}
                farben={farben}
                neueFamilie={neueFamilie(abschnitte, i, namen)}
                onWahl={() => waehle(a.schluessel)}
                onBestaetigen={() => bestaetige(a)}
                onAendern={() => setzeDialog({ abschnitt: a, vorlage: alsEintrag(a) })}
              />
            ))}
          </ol>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" className="border-dashed border-input bg-card" onClick={() => setzeDialog({ vorlage: { id: neueId("b"), name: "" } })}>
              <Plus aria-hidden="true" />Jemanden eintragen
            </Button>
            {ausgeblendet.length > 0 && (
              <Button
                variant="ghost"
                onClick={() => aendere(`Vorschläge für den Hof ${name} wieder gezeigt`, (stand, u) => aendereHof(stand, name, (h) => ({ ...h, keineBesitzer: undefined }), u))}
              >
                <Undo2 aria-hidden="true" />Wieder vorschlagen<span className="text-muted-foreground">({ausgeblendet.length})</span>
              </Button>
            )}
          </div>
          {weitere.length > 0 && (
            <div className="mt-5 border-t pt-4">
              <h3 className="font-serif text-lg font-semibold">Auch vlg. {name}</h3>
              <ul className="flex flex-wrap gap-x-5">
                {weitere.map((p) => (
                  <li key={p.id}><Link to={`/person/${p.id}`} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">{[p.vorname, p.nachname].filter(Boolean).join(" ")}</Link></li>
                ))}
              </ul>
            </div>
          )}
        </Kasten>

        <div className="grid gap-6">
          {gewaehlt?.person && <Einzelheiten abschnitt={gewaehlt} />}
          <Kasten titel="Der Hof">
            <dl className="grid gap-3">
              <Angabe name="Lage" wert={ansicht.lage} zusatz={!hof?.lage && ansicht.lage ? "aus den Wohnorten" : undefined} />
              <Angabe name="Art" wert={hof?.art} />
              <Angabe name="Besitz" wert={hof?.besitz} />
              <Angabe name="Geschichte und Notizen" wert={hof?.notiz} />
            </dl>
            <h3 className="mt-5 mb-2 font-serif text-lg font-semibold">Fotos</h3>
            <Fotoleiste hof={name} />
          </Kasten>
          {linien.length > 0 && (
            <Kasten titel="Verbunden mit">
              <ul className="grid gap-1">
                {linien.map((l) => {
                  const andere = l.von === name ? l.nach : l.von;
                  return (
                    <li key={`${l.von}/${l.nach}/${l.person.id}`} className="leading-snug">
                      <Link to={hofadresse(andere)} className="inline-flex min-h-11 items-center font-serif text-lg font-semibold text-primary underline underline-offset-4">{andere}</Link>
                      <p className="pb-1 text-muted-foreground">{l.von === name ? "Von hier dorthin: " : "Von dort hierher: "}{l.text}</p>
                    </li>
                  );
                })}
              </ul>
            </Kasten>
          )}
          {hof && (
            <Button variant="ghost" className="justify-self-start text-destructive hover:text-destructive" onClick={() => setzeDialog("loeschen")}>
              <Trash2 aria-hidden="true" />Eingetragenes löschen
            </Button>
          )}
        </div>
      </div>

      {dialog === "hof" && (
        <HofDialog ansicht={ansicht} onZu={() => setzeDialog(undefined)} onFertig={(neu) => {
          setzeDialog(undefined);
          if (neu !== name) void navigiere(hofadresse(neu), { replace: true });
        }} />
      )}
      {typeof dialog === "object" && (
        <BesitzerDialog
          hof={name}
          abschnitt={dialog.abschnitt}
          vorlage={dialog.vorlage}
          onZu={() => setzeDialog(undefined)}
          onFertig={(schluessel) => {
            setzeDialog(undefined);
            waehle(schluessel);
          }}
        />
      )}
      <AlertDialog open={dialog === "loeschen"} onOpenChange={(offen) => !offen && setzeDialog(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Alles Eingetragene zum Hof {name} löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Es kommt für 30 Tage in den Papierkorb. Die Personen und ihr Vulgoname bleiben, ebenso die Schätzung aus den Lebensdaten.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => {
              waehle(undefined);
              aendere(`Eingetragenes zum Hof ${name} gelöscht`, (stand, urheber) => loescheHof(stand, name, urheber));
            }}>
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Name der Familie, wenn der Hof hier in andere Hände kommt. */
function neueFamilie(abschnitte: Abschnitt[], i: number, namen: (f: string) => string): string | undefined {
  const { familie } = abschnitte[i]!;
  const davor = abschnitte.slice(0, i).findLast((a) => a.familie)?.familie;
  return familie && davor && familie !== davor ? namen(familie) : undefined;
}

function Kasten({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section aria-label={titel} className="min-w-0 rounded-xl border bg-card p-4 shadow-sm sm:p-6">
      <h2 className="mb-4 text-2xl font-semibold">{titel}</h2>
      {children}
    </section>
  );
}

function Angabe({ name, wert, zusatz }: { name: string; wert?: string; zusatz?: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="leading-snug whitespace-pre-line wrap-break-word">
        {wert ?? "Noch nichts eingetragen"}{zusatz && <span className="text-muted-foreground"> · {zusatz}</span>}
      </dd>
    </div>
  );
}

interface ZeileProps {
  abschnitt: Abschnitt;
  letzte: boolean;
  gewaehlt: boolean;
  farben: Map<string, number>;
  neueFamilie?: string;
  onWahl: () => void;
  onBestaetigen: () => void;
  onAendern: () => void;
}

function Zeile({ abschnitt: a, letzte, gewaehlt, farben, neueFamilie, onWahl, onBestaetigen, onAendern }: ZeileProps) {
  return (
    <li className="relative flex gap-3">
      <div aria-hidden="true" className="relative w-6 shrink-0">
        {!letzte && <span className="absolute top-6 -bottom-4 left-2.75 border-l-2" />}
        <span className="absolute top-3.5 left-0 size-6 rounded-md" style={abschnittsfarbe(a, farben)} />
      </div>
      <div className={cn("mb-3 min-w-0 flex-1 rounded-lg px-3 pb-3", gewaehlt && "bg-accent text-accent-foreground")}>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          {a.person ? (
            <button type="button" aria-pressed={gewaehlt} onClick={onWahl} className="min-h-11 cursor-pointer rounded-md text-left font-serif text-lg leading-snug font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring">
              {a.name}
            </button>
          ) : (
            <p className="flex min-h-11 items-center font-serif text-lg leading-snug font-semibold">{a.name}</p>
          )}
          <span>{a.jahre}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {a.wie && <span className="rounded-full bg-secondary px-3 py-0.5 text-secondary-foreground">{a.wie}</span>}
          {neueFamilie && <span className="rounded-full border-2 bg-card px-3 text-foreground" style={{ borderColor: abschnittsfarbe({ ...a, stand: "bestaetigt" }, farben).background as string }}>ab hier Familie {neueFamilie}</span>}
          {a.stand === "vermutet" && a.eintrag && <span className="rounded-full border border-dashed border-input px-3">vermutet</span>}
        </div>
        {a.grund && <p className={cn("mt-1 leading-snug", !gewaehlt && "text-muted-foreground")}>{a.grund}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          {a.stand === "vermutet" && !a.eintrag && <Button variant="outline" className="border-input bg-card" aria-label={`Stimmt so: ${a.name}, ${a.jahre}`} onClick={onBestaetigen}><Check aria-hidden="true" />Stimmt so</Button>}
          <Button variant={a.eintrag ? "ghost" : "outline"} className={a.eintrag ? "px-2" : "border-input bg-card"} aria-label={`${a.stand === "offen" ? "Eintragen" : "Ändern"}: ${a.name}, ${a.jahre}`} onClick={onAendern}>
            <Pencil aria-hidden="true" />{a.stand === "offen" ? "Eintragen" : "Ändern"}
          </Button>
        </div>
      </div>
    </li>
  );
}

function Einzelheiten({ abschnitt: { person, name, jahre, wie, grund, stand } }: { abschnitt: Abschnitt }) {
  const { baum } = useStand();
  if (!person) return null;
  const familie = familienVon(baum, person).flatMap((f) => partnerIn(baum, f, person) ?? []);
  return (
    <Kasten titel={name}>
      <p className="-mt-3 mb-4 text-muted-foreground">{[lebensjahre(person), person.beruf].filter(Boolean).join(" · ")}</p>
      <dl className="grid gap-3">
        <Angabe name="Am Hof" wert={`${jahre}${stand === "vermutet" ? " (vermutet)" : ""}`} />
        {wie && <Angabe name="Wie übernommen" wert={wie} />}
        {familie.length > 0 && <Angabe name="Familie" wert={familie.map((p) => [kurzName(p), lebensjahre(p)].filter(Boolean).join(", ")).join("\n")} />}
        {grund && <Angabe name={stand === "bestaetigt" ? "Quelle" : "Woher"} wert={grund.replace(/^Quelle: /, "")} />}
      </dl>
      <Button asChild variant="outline" className="mt-5 border-input bg-card"><Link to={`/person/${person.id}`}><UserRound aria-hidden="true" />Zur Person</Link></Button>
    </Kasten>
  );
}
