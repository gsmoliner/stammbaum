import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { kartenorte, uebersprungen, verortet, wer, type Kartenort } from "@/model/orte";
import { useStand } from "@/stand/kontext";

/** Orte, die noch nicht auf der Karte liegen, zum Durchgehen. */
export function Orte() {
  const { baum } = useStand();
  const [offene, keine] = useMemo(() => {
    const ohne = kartenorte(baum).filter((o) => !verortet(o));
    return [ohne.filter((o) => !uebersprungen(o)), ohne.filter(uebersprungen)];
  }, [baum]);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-14 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Orte zuordnen</h1>
      <p className="mt-3 mb-6 text-lg">
        {offene.length === 0
          ? "Alle Orte sind zugeordnet."
          : `${offene.length === 1 ? "1 Ort liegt" : `${offene.length} Orte liegen`} noch nicht auf der Karte. Tippe einen an und zeige, wo er ist. Der Name bei den Personen bleibt, wie er ist.`}
      </p>
      <Liste orte={offene} />
      {keine.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-2xl font-semibold">Kein Ort ({keine.length})</h2>
          <Liste orte={keine} />
        </>
      )}
      <Button asChild variant="outline" className="mt-6 border-input bg-card"><Link to="/karte">Zur Karte der Orte</Link></Button>
    </div>
  );
}

function Liste({ orte }: { orte: Kartenort[] }) {
  if (!orte.length) return null;
  return (
    <ul className="divide-y rounded-xl border bg-card px-2">
      {orte.map((o) => (
        <li key={o.schluessel}>
          <Link
            to={`/orte/${encodeURIComponent(o.schluessel)}`}
            className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <span className="min-w-0 flex-1 wrap-break-word">
              <span className="block font-serif text-lg font-semibold">{o.name}</span>
              <span className="block text-muted-foreground">{wer(o)}</span>
            </span>
            <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
