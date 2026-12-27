import { ArrowLeft, ChevronRight, UserStar } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";
import { LetzteAenderung } from "@/components/LetzteAenderung";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";
import { imBaum, personAus, useWeg, zurueckZiel } from "@/stand/weg";

/** Immer an derselben Stelle: zurück, die letzten Personen, heim zur Stammperson. */
export function Wegleiste({ mitAenderung }: { mitAenderung?: boolean }) {
  const { baum, letzteAenderung } = useStand();
  const weg = useWeg();
  const navigiere = useNavigate();
  const { pathname } = useLocation();
  const zurueck = zurueckZiel(baum, weg);
  const start = startpersonId(baum);
  const aenderung = mitAenderung && <LetzteAenderung inLeiste className="min-w-0 rounded-md bg-accent pl-3" />;
  // Auch wenn die letzte Person gelöscht wurde, muss das rückgängig zu machen sein.
  if (!start) return aenderung || null;
  // Wer im Stammbaum unterwegs ist, bleibt im Stammbaum.
  const ziel = (id: string) => (imBaum(pathname) ? `/baum/${id}` : `/person/${id}`);
  const hier = pathname === "/baum" ? start : personAus(pathname);
  const spur = weg.spur.flatMap((id) => baum.personen[id] ?? []);

  return (
    <nav aria-label="Weg" className="flex h-(--wegleiste) items-center gap-2 px-1 lg:px-5">
      {zurueck && (
        <Button variant="ghost" className="min-w-0 shrink justify-start px-2 text-primary schlank:h-9 lg:max-w-[45%]" aria-label={zurueck.text} onClick={() => void navigiere(zurueck.schritte)}>
          <ArrowLeft aria-hidden="true" />
          <span className="truncate max-lg:hidden">{zurueck.text}</span>
          {/* Am Handy ist nur Platz für den Namen, und der ist das Wichtige. */}
          <span className="truncate lg:hidden">{zurueck.text.replace(/^Zurück zu( den|[mr])? ((Stammbaum|Schaubildern|Zeitleiste) von |ganzen )?/, "")}</span>
        </Button>
      )}
      {aenderung}
      {/* Neben dem Hinweis blieben von den Namen auf den meisten Schirmen nur die Pfeile übrig. */}
      {spur.length > 1 && (
        <ol aria-label="Zuletzt besucht" className={cn("flex min-w-0 flex-1 items-center justify-end overflow-hidden max-lg:hidden", mitAenderung && letzteAenderung && "max-2xl:hidden")}>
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
      {/* Wer schon dort ist, braucht den Knopf nicht. */}
      {pathname !== ziel(start) && pathname !== "/baum" && (
        <Button asChild variant="outline" className="ml-auto border-input bg-card schlank:h-9 max-lg:px-3">
          <Link to={ziel(start)} aria-label={`Zur Stammperson ${kurzName(baum.personen[start]!)}`}>
            <UserStar aria-hidden="true" />
            <span className="max-lg:hidden">Zur Stammperson</span>
            <span className="lg:hidden">Stammperson</span>
          </Link>
        </Button>
      )}
    </nav>
  );
}
