import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { Button } from "@/components/ui/button";
import { kurzName } from "@/model/abfragen";
import { MONATE } from "@/model/datum";
import { gedenktage, gedenktext, type Gedenktag } from "@/model/gedenktage";
import { useStand } from "@/stand/kontext";

const VORAUS = 7;
const ZUERST = 4;

/** Geburts-, Hochzeits- und Todestage von heute und den nächsten Tagen. */
export function Gedenktage() {
  const { baum } = useStand();
  const [alle, setzeAlle] = useState(false);
  const tage = useMemo(() => gedenktage(baum, VORAUS), [baum]);
  const heute = tage.filter((t) => t.inTagen === 0);
  const spaeter = tage.filter((t) => t.inTagen > 0);
  const sichtbar = alle ? spaeter : spaeter.slice(0, ZUERST);
  return (
    <section aria-labelledby="gedenktage" className="mt-6 rounded-xl border bg-card p-5 shadow-sm">
      <h2 id="gedenktage" className="text-2xl font-semibold">Heute in der Familie</h2>
      {heute.length ? <Liste tage={heute} /> : <p className="mt-2 text-muted-foreground">Heute ist kein Gedenktag.</p>}
      {sichtbar.length > 0 && (
        <>
          <h3 className="mt-5 font-sans font-semibold text-muted-foreground">In den nächsten Tagen</h3>
          <Liste tage={sichtbar} />
        </>
      )}
      {spaeter.length > sichtbar.length && (
        <Button variant="outline" className="mt-2 border-input bg-card" onClick={() => setzeAlle(true)}>
          Alle {spaeter.length} anzeigen
        </Button>
      )}
    </section>
  );
}

function Liste({ tage }: { tage: Gedenktag[] }) {
  return (
    <ul className="-mx-2 mt-1 grid gap-x-6 md:grid-cols-2">
      {tage.map((t) => (
        <li key={t.id}>
          <Link
            to={`/person/${t.personen[0]!.id}`}
            className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <span className="flex shrink-0 -space-x-4">{t.personen.map((p) => <Bildnis key={p.id} person={p} />)}</span>
            <span className="min-w-0">
              <span className="block font-serif text-lg leading-snug font-semibold">{t.personen.map(kurzName).join(" und ")}</span>
              <span className="block leading-snug text-muted-foreground">{[wann(t), gedenktext(t)].filter(Boolean).join(" · ")}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function wann({ inTagen, tag }: Gedenktag): string {
  if (inTagen === 0) return "";
  return inTagen === 1 ? "morgen" : `${tag.getUTCDate()}. ${MONATE[tag.getUTCMonth()]}`;
}
