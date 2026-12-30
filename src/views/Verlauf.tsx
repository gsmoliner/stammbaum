import { History } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { kurzName } from "@/model/abfragen";
import type { VerlaufEintrag } from "@/model/typen";
import { erreichbar, zurueckZu } from "@/model/verlauf";
import { VULGO_TEXT } from "@/model/vulgo";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

const JE_SEITE = 40;
const tag = (zeit: string) => new Date(zeit).toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const uhr = (zeit: string) => new Date(zeit).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });
const wann = (zeit: string) => `${new Date(zeit).toLocaleDateString("de-AT", { day: "numeric", month: "long" })}, ${uhr(zeit)}`;

/** Was wann von wem geändert wurde, mit dem Weg zurück zu einem früheren Stand. */
export function Verlauf() {
  const { baum, aendere, drive } = useStand();
  const [suche] = useSearchParams();
  const [mehr, setzeMehr] = useGemerkt("mehr", 1);
  const [wahl, setzeWahl] = useState<{ stelle: number; name: string }>();
  const { verlauf } = baum;
  const person = baum.personen[suche.get("person") ?? ""];
  const passend = verlauf
    .map((eintrag, stelle) => ({ eintrag, stelle }))
    .filter(({ eintrag }) => !person || eintrag.personen.includes(person.id))
    .reverse();
  const gezeigt = passend.slice(0, mehr * JE_SEITE);
  const tage = new Map<string, typeof gezeigt>();
  for (const g of gezeigt) tage.set(tag(g.eintrag.zeit), [...(tage.get(tag(g.eintrag.zeit)) ?? []), g]);
  const wer = ({ von }: VerlaufEintrag) => (von === "lokal" ? "" : von === drive?.email ? " · du" : ` · ${von}`);
  const zurueckgenommen = wahl ? verlauf.length - 1 - wahl.stelle : 0;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">{person ? `Änderungen bei ${kurzName(person)}` : "Änderungsverlauf"}</h1>
      <p className="mt-3 text-lg">
        {!passend.length ? "Hier steht, was sich ändert, sobald du etwas bearbeitest."
          : person ? "Alles, was hier geändert wurde, das Neueste zuerst."
          : "Alles, was geändert wurde, das Neueste zuerst. Du kannst zu einem früheren Stand zurück."}
      </p>
      {person && passend.length > 0 && <p className="mt-2 text-muted-foreground">Etwas zurücknehmen geht über „Alle Änderungen zeigen“: Dort steht bei jedem Eintrag „Zurück zu diesem Stand“. Das nimmt auch alles zurück, was danach geändert wurde.</p>}
      {person && <Button asChild variant="outline" className="mt-4 border-input bg-card"><Link to="/verlauf">Alle Änderungen zeigen</Link></Button>}
      {[...tage].map(([name, eintraege]) => (
        <section key={name} aria-label={name}>
          <h2 className="mt-6 mb-2 text-xl font-semibold">{name}</h2>
          <ul className="divide-y rounded-xl border bg-card px-4">
            {eintraege.map(({ eintrag, stelle }) => (
              <li key={stelle} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-72 leading-snug wrap-break-word">
                  <Eintragstext eintrag={eintrag} />
                  {eintrag.text === VULGO_TEXT && eintrag.zurueck && (
                    <Link to="/vulgonamen" className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">Liste ansehen</Link>
                  )}
                  {eintrag.details?.map((d) => <p key={d}>{d}</p>)}
                  <p className="text-muted-foreground">{uhr(eintrag.zeit)} Uhr{wer(eintrag)}</p>
                </div>
                {!person && erreichbar(verlauf, stelle) && (
                  <Button variant="outline" aria-label={`Zurück zu diesem Stand: nach „${eintrag.text}“, ${wann(eintrag.zeit)}`} onClick={() => setzeWahl({ stelle, name: wann(eintrag.zeit) })}>
                    Zurück zu diesem Stand
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {passend.length > gezeigt.length && <Button variant="outline" className="mt-4 w-full" onClick={() => setzeMehr(mehr + 1)}>Ältere Änderungen</Button>}
      {!person && gezeigt.length === verlauf.length && erreichbar(verlauf, -1) && (
        <Button variant="outline" className="mt-4 border-input bg-card" onClick={() => setzeWahl({ stelle: -1, name: "vor der ersten Änderung" })}>
          <History aria-hidden="true" />
          Zurück zum Stand davor
        </Button>
      )}
      {!person && !!verlauf.length && (
        <p className="mt-6 text-muted-foreground">
          Noch weiter zurück geht es mit den Sicherungen in den <Link to="/einstellungen?bei=sicherungen" className="font-medium text-primary underline underline-offset-4">Einstellungen</Link>.
        </p>
      )}
      <AlertDialog open={!!wahl} onOpenChange={(offen) => !offen && setzeWahl(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Zurück zu diesem Stand?</AlertDialogTitle>
            <AlertDialogDescription>
              {zurueckgenommen === 1 ? "Eine spätere Änderung wird" : `${zurueckgenommen} spätere Änderungen werden`} zurückgenommen
              {wahl && wahl.stelle >= 0 && `, der Stammbaum ist dann wie am ${wahl.name}`}. Seither hinzugefügte Personen und Fotos
              kommen in den Papierkorb. Auch dieser Schritt steht danach im Verlauf und lässt sich zurücknehmen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                wahl &&
                aendere(wahl.stelle < 0 ? "Zurück zum Stand vor der ersten Änderung" : `Zurück zum Stand vom ${wahl.name}`, (stand, urheber) =>
                  // Kam inzwischen eine andere Fassung herein, stimmt die Stelle nicht mehr.
                  stand.verlauf === verlauf ? zurueckZu(stand, wahl.stelle, urheber) : stand,
                )
              }
            >
              Zurücksetzen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Führt zur Person, wenn es genau eine ist und es sie noch gibt. */
function Eintragstext({ eintrag }: { eintrag: VerlaufEintrag }) {
  const { baum } = useStand();
  const [id, zweite] = eintrag.personen;
  const klasse = "font-serif text-lg font-semibold";
  if (!id || zweite || !baum.personen[id]) return <p className={klasse}>{eintrag.text}</p>;
  return (
    <p>
      <Link to={`/person/${id}`} className={`${klasse} flex min-h-11 items-center text-primary underline decoration-1 underline-offset-4`}>{eintrag.text}</Link>
    </p>
  );
}
