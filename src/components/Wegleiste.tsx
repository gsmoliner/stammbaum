import { ArrowLeft, ChevronRight, History, UserRound, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { LetzteAenderung } from "@/components/LetzteAenderung";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useFlach } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { imBaum, personAus, useWeg, zurueckZiel } from "@/stand/weg";

/** Heißt im Nutzungsprotokoll weiter so, denn dort darf kein Name stehen. */
const HEIMKNOPF = "Zur Stammperson";

/** Vorgelesen wird der ganze Name, auf dem Knopf genügt der erste Vorname. */
const heimtext = (p: Person) => ({ text: `Zurück zu ${kurzName(p)}`, vorname: p.vorname.split(" ")[0] || kurzName(p) });

/** Wohin es von hier aus zurück und heim geht; ohne `start` ist noch niemand eingetragen. */
function useWegziele() {
  const { baum } = useStand();
  const weg = useWeg();
  const { pathname } = useLocation();
  const start = startpersonId(baum);
  // Wer im Stammbaum unterwegs ist, bleibt im Stammbaum.
  const ziel = (id: string) => (imBaum(pathname) ? `/baum/${id}` : `/person/${id}`);
  // Wer schon dort ist, braucht den Knopf nicht.
  const heim = start && pathname !== ziel(start) && pathname !== "/baum" ? { ziel: ziel(start), ...heimtext(baum.personen[start]!) } : undefined;
  return { baum, weg, pathname, zurueck: start ? zurueckZiel(baum, weg) : undefined, start, ziel, heim };
}

/** Am PC immer an derselben Stelle: zurück, die letzten Personen, heim zu der Person, bei der der Stammbaum beginnt. Bei wenig Höhe übernimmt das `Seitenweg`. */
export function Wegleiste() {
  const { letzteAenderung } = useStand();
  const flach = useFlach();
  // Welcher Stand beim Schließen galt: Nach der nächsten Änderung ist der Hinweis wieder da.
  const [geschlossen, setzeGeschlossen] = useState<object>();
  const navigiere = useNavigate();
  const { baum, weg, pathname, zurueck, start, ziel, heim } = useWegziele();
  const aenderung = <LetzteAenderung inLeiste className="min-w-0 rounded-md bg-accent pl-3" />;
  if (flach) {
    const zu = geschlossen === baum;
    return (
      <div data-dicht="" data-wegleiste={letzteAenderung && !zu ? "" : undefined} className={cn("flex items-center gap-2", letzteAenderung && !zu && "h-(--wegleiste) border-b px-3")}>
        {!zu && aenderung}
        {letzteAenderung && !zu && <Button variant="ghost" size="icon" className="schlank:h-9" aria-label="Hinweis schließen" onClick={() => setzeGeschlossen(baum)}><X aria-hidden="true" /></Button>}
      </div>
    );
  }
  // Auch wenn die letzte Person gelöscht wurde, muss das rückgängig zu machen sein.
  if (!start) return <div className="border-b">{aenderung}</div>;
  const hier = pathname === "/baum" ? start : personAus(pathname);
  const spur = weg.spur.flatMap((id) => baum.personen[id] ?? []);

  return (
    <nav aria-label="Weg" className="flex h-(--wegleiste) items-center gap-2 border-b px-5">
      {zurueck && (
        <Button variant="ghost" className="min-w-0 max-w-[45%] shrink justify-start px-2 text-primary schlank:h-9" data-einmal aria-label={zurueck.text} onClick={() => void navigiere(zurueck.schritte)}>
          <ArrowLeft aria-hidden="true" />
          <span className="truncate">{zurueck.text}</span>
        </Button>
      )}
      {aenderung}
      {/* Neben dem Hinweis blieben von den Namen auf den meisten Schirmen nur die Pfeile übrig. */}
      {spur.length > 1 && (
        <ol aria-label="Zuletzt besucht" className={cn("flex min-w-0 flex-1 items-center justify-end overflow-hidden", letzteAenderung && "max-2xl:hidden")}>
          {spur.map((p, i) => (
            <li key={p.id} className="flex min-w-0 items-center">
              {i > 0 && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
              <Link
                to={ziel(p.id)}
                aria-current={p.id === hier ? "true" : undefined}
                className="flex min-h-11 schlank:min-h-9 min-w-0 items-center rounded-md px-1.5 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset aria-[current]:font-semibold"
              >
                <span className="truncate">{kurzName(p)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {/* Führt „Zurück“ schon dorthin, stünde links dasselbe noch einmal. */}
      {heim && zurueck?.text !== heim.text && (
        <Button asChild variant="outline" className="ml-auto border-input bg-card schlank:h-9">
          <Link to={heim.ziel} data-knopf={HEIMKNOPF} aria-label={heim.text} title={heim.text}>Zurück zu {heim.vorname}</Link>
        </Button>
      )}
    </nav>
  );
}

/** Dasselbe in der Seitenleiste, wenn das Fenster niedrig ist: Oben kostete es jede Seite eine Zeile. */
export function Seitenweg() {
  const flach = useFlach();
  const navigiere = useNavigate();
  const { baum, weg, pathname, zurueck, start, ziel, heim } = useWegziele();
  const [offen, setzeOffen] = useState(false);
  if (!flach || !start) return null;
  const hier = pathname === "/baum" ? start : personAus(pathname);
  const andere = weg.spur.flatMap((id) => (id !== hier && baum.personen[id]) || []).reverse();
  return (
    // Die Höhe bleibt auch ohne Knöpfe, sonst spränge das Menü darunter.
    <nav aria-label="Weg" className="flex min-h-11 shrink-0 flex-wrap items-center gap-0.5 schlank:min-h-9">
      {zurueck && (
        <Button variant="ghost" className="px-1.5 text-primary has-[>svg]:px-1.5 schlank:h-9" data-einmal aria-label={zurueck.text} title={zurueck.text} onClick={() => void navigiere(zurueck.schritte)}>
          <ArrowLeft aria-hidden="true" />Zurück
        </Button>
      )}
      {andere.length > 0 && (
        <Button variant="ghost" className="px-1.5 text-primary has-[>svg]:px-1.5 schlank:h-9" aria-label="Zuletzt besucht" title="Zuletzt besucht" onClick={() => setzeOffen(true)}>
          <History aria-hidden="true" />
        </Button>
      )}
      {/* Neben „Zurück“ ist nur Platz für „Zu Alois“. */}
      {heim && (
        <Button asChild variant="outline" className="ml-auto border-input bg-card px-2 has-[>svg]:px-2 schlank:h-9">
          <Link to={heim.ziel} data-knopf={HEIMKNOPF} aria-label={heim.text} title={heim.text}><UserRound aria-hidden="true" className="xl:hidden" /><span className="max-w-24 truncate max-xl:sr-only">Zu {heim.vorname}</span></Link>
        </Button>
      )}
      <Dialog open={offen} onOpenChange={setzeOffen}>
        <DialogContent>
          <DialogTitle>Zuletzt besucht</DialogTitle>
          <DialogDescription className="sr-only">Die letzten Personen, die neueste zuerst.</DialogDescription>
          <ul className="-mx-2 grid gap-1" onClick={() => setzeOffen(false)}>
            {andere.map((p) => <li key={p.id}><PersonenZeile person={p} ziel={ziel(p.id)} /></li>)}
          </ul>
        </DialogContent>
      </Dialog>
    </nav>
  );
}

/** Dasselbe in der Kopfzeile am Handy. Auf der Startseite und ohne Rückweg bekommt die Suche den Platz. */
export function Handyweg({ suche }: { suche: (mitRueckweg: boolean) => ReactNode }) {
  const navigiere = useNavigate();
  const { pathname, zurueck: vorher, heim } = useWegziele();
  const zurueck = pathname === "/" ? undefined : vorher;
  return (
    <>
      {!zurueck && suche(false)}
      {(zurueck || heim) && (
        <nav aria-label="Weg" className={cn("flex items-center gap-2", zurueck && "min-w-0 flex-1")}>
          {zurueck && (
            <Button variant="ghost" className="mr-auto -ml-2 min-w-0 shrink justify-start px-2 text-primary" data-einmal aria-label={zurueck.text} onClick={() => void navigiere(zurueck.schritte)}>
              <ArrowLeft aria-hidden="true" />
              {/* Hier ist nur Platz für den Namen, und der ist das Wichtige. */}
              <span className="truncate">{zurueck.text.replace(/^Zurück zu( den|[mr])? ((Stammbaum|Schaubildern|Zeitleiste) von |ganzen )?/, "")}</span>
            </Button>
          )}
          {heim && (
            <Button asChild variant="outline" size="icon" className="border-input bg-card">
              <Link to={heim.ziel} data-knopf={HEIMKNOPF} aria-label={heim.text} title={heim.text}><UserRound aria-hidden="true" /></Link>
            </Button>
          )}
        </nav>
      )}
      {zurueck && suche(true)}
    </>
  );
}
