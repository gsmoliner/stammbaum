import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { MONATE } from "@/model/datum";
import { ohneZusatz } from "@/model/namen";
import { gedenktage, gedenktext, type Gedenktag } from "@/model/gedenktage";
import { useStand } from "@/stand/kontext";

const VORAUS = 7;
const ZUERST = 4;
/** Am Handy zusammen mit den heutigen, sonst füllt die Liste mehrere Schirme. */
const ZUERST_HANDY = 3;

/** Geburts-, Hochzeits- und Todestage von heute und den nächsten Tagen. */
export function Gedenktage({ className, einspaltig }: { className?: string; einspaltig?: boolean }) {
  const { baum } = useStand();
  const [alle, setzeAlle] = useState(false);
  const tage = useMemo(() => gedenktage(baum, VORAUS), [baum]);
  const heute = tage.filter((t) => t.inTagen === 0);
  const spaeter = tage.filter((t) => t.inTagen > 0);
  // Ob das Gerät schmal ist, entscheidet CSS.
  const amHandyWeg = (stelle: number) => !alle && stelle >= ZUERST_HANDY;
  const amPcWeg = (stelle: number) => !alle && stelle >= ZUERST;
  const zeile = (t: Gedenktag, stelle: number, unter: number): Zeile => ({ tag: t, klasse: cn(amHandyWeg(stelle) && "max-md:hidden", amPcWeg(unter) && "md:hidden") });
  return (
    <section aria-labelledby="gedenktage" className={cn("rounded-xl border bg-card p-5 shadow-sm lg:p-4 kompakt:p-4", className)}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="gedenktage" className="text-2xl font-semibold">Heute in der Familie</h2>
        {heute[0] && <p className="text-muted-foreground">{tagUndMonat(heute[0].tag)}</p>}
      </div>
      {heute.length ? <Liste hervor einspaltig={einspaltig} zeilen={heute.map((t, i) => zeile(t, i, 0))} /> : <p className="mt-2 text-muted-foreground">Heute ist kein Gedenktag.</p>}
      {spaeter.length > 0 && (
        <div className={cn(amHandyWeg(heute.length) && "max-md:hidden")}>
          <h3 className="mt-5 font-sans font-semibold text-muted-foreground kompakt:mt-3">In den nächsten Tagen</h3>
          <Liste einspaltig={einspaltig} zeilen={spaeter.map((t, i) => zeile(t, heute.length + i, i))} />
        </div>
      )}
      {(amHandyWeg(tage.length - 1) || amPcWeg(spaeter.length - 1)) && (
        <Button
          variant="outline"
          className={cn("mt-2 border-input bg-card", !amHandyWeg(tage.length - 1) && "max-md:hidden", !amPcWeg(spaeter.length - 1) && "md:hidden")}
          onClick={() => setzeAlle(true)}
        >
          Alle {tage.length} anzeigen
        </Button>
      )}
    </section>
  );
}

interface Zeile {
  tag: Gedenktag;
  klasse: string;
}

/** Bei Paaren ohne Hofnamen, damit beide Namen in zwei Zeilen passen. */
const namen = ({ personen }: Gedenktag) =>
  personen.length > 1 ? personen.map((p) => kurzName({ ...p, nachname: ohneZusatz(p.nachname), vulgoname: undefined })).join(" und ") : personen.map(kurzName).join("");

/** `hervor` tönt die Einträge von heute. Bewusst ohne Symbol, weil auch Todestage dabei sind. */
function Liste({ zeilen, hervor = false, einspaltig }: { zeilen: Zeile[]; hervor?: boolean; einspaltig?: boolean }) {
  return (
    <ul className={cn("-mx-2 mt-1 grid gap-x-6 md:grid-cols-2", einspaltig && "flach:grid-cols-1", hervor && "mt-2 rounded-r-lg border-l-4 border-primary bg-accent")}>
      {zeilen.map(({ tag: t, klasse }) => (
        <li key={t.id} className={klasse}>
          <Link
            to={`/person/${t.personen[0]!.id}`}
            className={cn(
              "flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5 kompakt:min-h-12 kompakt:py-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
              // Auf der getönten Fläche wäre die übliche Tönung beim Darüberfahren nicht zu sehen.
              hervor ? "hover:bg-card" : "hover:bg-accent",
            )}
          >
            <span className="flex shrink-0 -space-x-4">{t.personen.map((p) => <Bildnis key={p.id} person={p} />)}</span>
            <span className="min-w-0">
              <span className="block font-serif text-lg leading-snug font-semibold">{namen(t)}</span>
              <span className="block leading-snug text-muted-foreground">{[wann(t), gedenktext(t)].filter(Boolean).join(" · ")}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const tagUndMonat = (tag: Date) => `${tag.getUTCDate()}. ${MONATE[tag.getUTCMonth()]}`;

function wann({ inTagen, tag }: Gedenktag): string {
  if (inTagen === 0) return "";
  return inTagen === 1 ? "morgen" : tagUndMonat(tag);
}
