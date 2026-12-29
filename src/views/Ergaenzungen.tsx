import { Inbox, RefreshCw, Search } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { BitteTeilen } from "@/components/BitteTeilen";
import { BriefkastenCode } from "@/components/BriefkastenCode";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { abgelaufen, wartetEinzeln, type Anfrage, type Ergaenzungen as Liste } from "@/drive/ergaenzungen";
import { BriefkastenFehler } from "@/lib/briefkasten";
import { useVertraute } from "@/lib/vertraute";
import { kurzName } from "@/model/abfragen";
import { useStand, type DriveZugang } from "@/stand/kontext";

const tag = (zeit: string) => new Date(zeit).toLocaleDateString("de-AT", { dateStyle: "long" });

/** Verschickte Bitten und eingetroffene Antworten. */
export function Ergaenzungen() {
  const { drive, beispiel } = useStand();
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-14 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Ergänzungen</h1>
      <p className="mt-2 text-lg">Bitte Verwandte, fehlende Angaben selbst einzutragen. Den Link dafür findest du auf jeder Personenseite unter „Um Ergänzung bitten“. Hier landet auch, was Gäste im Familien-Link vorschlagen.</p>
      {drive && verbunden ? (
        <Uebersicht zugang={drive.ergaenzungen}>
          <Kasten titel="Funde aus der Recherche">
            <p>Was bei der Suche nach Vorfahren herausgekommen ist, siehst du hier einzeln durch, mit Quelle.</p>
            <Button asChild variant="outline" className="mt-3"><Link to="/funde"><Search aria-hidden="true" />Funde ansehen</Link></Button>
          </Kasten>
        </Uebersicht>
      ) : (
        <Kasten titel="Zuerst mit Google verbinden">
          <p>{beispiel ? "Im Beispiel lassen sich keine Links verschicken." : "Die Antworten liegen in deinem Google Drive."}</p>
          {drive && <Button className="mt-4" onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>Mit Google verbinden</Button>}
        </Kasten>
      )}
    </div>
  );
}

/** `children` steht vor „Erledigt“: Was fertig ist, gehört ans Ende. */
function Uebersicht({ zugang, children }: { zugang: DriveZugang["ergaenzungen"]; children: ReactNode }) {
  const { baum } = useStand();
  const vertraute = useVertraute();
  const [stand, setzeStand] = useState<Liste>();
  const [arbeitet, setzeArbeitet] = useState(true);
  const [meldung, setzeMeldung] = useState("");
  const [zurueck, setzeZurueck] = useState<Anfrage>();

  const melde = (e: unknown) => {
    const grund = e instanceof BriefkastenFehler ? e.grund : "netz";
    setzeMeldung(
      grund === "fehlt" ? "An dieser Adresse gibt es keinen Briefkasten. Neue Antworten holt die App nur unter alois-ahnenbuch.pages.dev ab."
      : grund === "code" ? "Der Code des Briefkastens hat sich geändert. Bitte gib ihn neu ein."
      : "Gerade nicht erreichbar. Bitte versuche es später noch einmal.",
    );
    if (grund === "code") setzeStand((s) => s && { ...s, code: undefined });
  };
  const [anfang] = useState(zugang);
  useEffect(() => {
    void (async () => {
      try {
        const da = await anfang.lade();
        if (!da) return setzeMeldung("Dieser Stammbaum liegt in einem anderen Google Drive. Bitten kann nur verschicken, wem er gehört.");
        setzeStand(da);
        setzeStand(await anfang.hole());
      } catch (e) {
        melde(e);
      }
      setzeArbeitet(false);
    })();
  }, [anfang]);
  const tu = async (arbeit: () => Promise<Liste>) => {
    setzeArbeitet(true);
    setzeMeldung("");
    try {
      setzeStand(await arbeit());
    } catch (e) {
      melde(e);
    }
    setzeArbeitet(false);
  };

  if (!stand) {
    return (
      <>
        <p role="status" className="mt-8 text-muted-foreground">{meldung || "Wird geladen …"}</p>
        {children}
      </>
    );
  }
  const name = (a: Anfrage) => {
    const p = baum.personen[a.personIds[0]!];
    return p ? kurzName(p) : "Gelöschte Person";
  };
  const alle = [...stand.anfragen].reverse();
  const neue = alle.filter(wartetEinzeln);
  const offene = alle.filter((a) => !a.antwort);
  const erledigte = alle.filter((a) => a.erledigt && !a.vorschlag?.mitbau);
  // Was abgelehnt wurde, lässt sich noch einmal durchsehen; Übernommenes steht im Änderungsverlauf.
  const abgelehnte = alle.filter((a) => a.erledigt && a.vorschlag?.mitbau && !a.zurueckgenommen && Object.values(a.entschieden ?? {}).includes("nein"));
  return (
    <>
      {!stand.code && <BriefkastenCode onCode={async (code) => { setzeStand(await zugang.verbinde(code)); setzeMeldung(""); }} />}
      <p role="status" className="mt-4 font-medium">{arbeitet && stand.code ? "Der Briefkasten wird geleert …" : meldung}</p>
      <Kasten titel="Neue Antworten">
        {vertraute.map((v) => (
          <p key={v.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2">
            <span><strong>Neu von {v.name}</strong> <span className="text-muted-foreground">· {v.kurz}</span></span>
            <Button asChild><Link to={`/mitbau/${v.id}`} aria-label={`Neues von ${v.name} ansehen`}><Inbox aria-hidden="true" />Ansehen</Link></Button>
          </p>
        ))}
        {neue.length ? (
          <ul className="divide-y">
            {neue.map((a) => (
              <li key={a.geheim} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><strong>{name(a)}</strong> <span className="text-muted-foreground">{a.vorschlag && `· Vorschlag von ${a.vorschlag.von ?? "einem Gast"} `}· abgeholt am {tag(a.antwort!.zeit)}</span></span>
                <Button asChild><Link to={`/ergaenzungen/${a.geheim}`} aria-label={`Antwort zu ${name(a)} ansehen`}><Inbox aria-hidden="true" />Ansehen</Link></Button>
              </li>
            ))}
          </ul>
        ) : (
          !vertraute.length && <p className="text-muted-foreground">Gerade liegt nichts da.</p>
        )}
        {stand.code && <Button variant="outline" className="mt-3" disabled={arbeitet} onClick={() => void tu(zugang.hole)}><RefreshCw aria-hidden="true" />Jetzt nachsehen</Button>}
      </Kasten>
      {offene.length > 0 && (
        <Kasten titel="Warten auf Antwort">
          <ul className="divide-y">
            {offene.map((a) => {
              const person = baum.personen[a.personIds[0]!];
              return (
                <li key={a.geheim} className="py-3">
                  <p><strong>{name(a)}</strong> <span className="text-muted-foreground">· {abgelaufen(a) ? `abgelaufen am ${tag(a.endet)}` : `gilt bis ${tag(a.endet)}`}</span></p>
                  {person && !abgelaufen(a) && (
                    <details>
                      <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring">Link noch einmal verschicken</summary>
                      <BitteTeilen anfrage={a} person={person} />
                    </details>
                  )}
                  <Button variant="ghost" className="-ml-2 px-2" disabled={arbeitet} aria-label={`Bitte an ${name(a)} zurückziehen`} onClick={() => setzeZurueck(a)}>Zurückziehen</Button>
                </li>
              );
            })}
          </ul>
        </Kasten>
      )}
      {children}
      {!!stand.neuigkeiten?.length && (
        <Kasten titel="Neu in der Familie">
          <p className="text-muted-foreground">Das sehen Gäste auf ihrer Startseite, nur zu Personen in ihrem Link.</p>
          <ul className="mt-2 divide-y">
            {[...stand.neuigkeiten].reverse().map((n) => {
              const person = baum.personen[n.personId];
              return (
                <li key={n.brief} className="flex flex-wrap items-center justify-between gap-2 py-1">
                  <span className="min-w-0 wrap-break-word"><strong>{n.von}</strong> bei {person ? kurzName(person) : "gelöschter Person"}: {n.was.join(", ")}</span>
                  <Button variant="ghost" className="px-2" disabled={arbeitet} aria-label={`Eintrag von ${n.von} entfernen`} onClick={() => void tu(() => zugang.entferneNeuigkeit(n.brief))}>Entfernen</Button>
                </li>
              );
            })}
          </ul>
        </Kasten>
      )}
      {abgelehnte.length > 0 && (
        <Kasten titel="Beim Mitbauen abgelehnt">
          <p className="text-muted-foreground">Doch richtig? 30 Tage lang kannst du es dir noch einmal vorlegen lassen.</p>
          <ul className="mt-2 divide-y">
            {/* Je Absender alles zusammen: Oft hängt eines am anderen. */}
            {[...new Set(abgelehnte.map((a) => a.vorschlag!.mitbau!.id))].map((id) => ({ id, seine: abgelehnte.filter((a) => a.vorschlag!.mitbau!.id === id) })).map(({ id, seine }) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-1">
                <span>Von {seine[0]!.vorschlag!.mitbau!.name} <span className="text-muted-foreground">· {seine.length === 1 ? "1 Eintrag" : `${seine.length} Einträge`}</span></span>
                <Button variant="ghost" className="px-2 text-primary" disabled={arbeitet} onClick={() => void tu(async () => { let danach = stand; for (const a of seine) danach = await zugang.legeNochmalVor(a.geheim); return danach; })}>Noch einmal vorlegen</Button>
              </li>
            ))}
          </ul>
        </Kasten>
      )}
      {erledigte.length > 0 && (
        <Kasten titel="Erledigt">
          <p className="text-muted-foreground">Hier kannst du noch 30 Tage nachlesen.</p>
          <ul className="mt-2 divide-y">
            {erledigte.map((a) => (
              <li key={a.geheim} className="flex flex-wrap items-center justify-between gap-2 py-1">
                <span>{name(a)} <span className="text-muted-foreground">{a.vorschlag && `· Vorschlag von ${a.vorschlag.von ?? "einem Gast"} `}· {tag(a.erledigt!)}</span></span>
                <Button asChild variant="ghost" className="px-2 text-primary"><Link to={`/ergaenzungen/${a.geheim}`} aria-label={`Antwort zu ${name(a)} noch einmal ansehen`}>Noch einmal ansehen</Link></Button>
              </li>
            ))}
          </ul>
        </Kasten>
      )}
      <AlertDialog open={!!zurueck} onOpenChange={(offen) => !offen && setzeZurueck(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bitte zurückziehen?</AlertDialogTitle>
            <AlertDialogDescription>Der Link gilt dann nicht mehr. Eine Antwort, die noch nicht abgeholt ist, geht dabei verloren.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { const a = zurueck!; void tu(() => zugang.zieheZurueck(a.geheim)); }}>Zurückziehen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Kasten({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 className="mb-3 text-2xl font-semibold">{titel}</h2>
      {children}
    </section>
  );
}
