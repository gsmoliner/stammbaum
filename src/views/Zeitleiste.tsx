import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Personenwahl } from "@/components/Personenwahl";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { zeigeDatum } from "@/model/datum";
import { startpersonId } from "@/model/uebersicht";
import { zeitleiste, type Zeitpunkt } from "@/model/zeitleiste";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

/** Das Leben einer Person der Reihe nach, mit dem, was in der Familie geschah. */
export function Zeitleiste() {
  const { baum, zuletzt } = useStand();
  const { id = zuletzt[0] ?? startpersonId(baum) ?? "" } = useParams();
  const navigiere = useNavigate();
  const [kinder, setzeKinder] = useGemerkt("kinder", true);
  const [geschwister, setzeGeschwister] = useGemerkt("geschwister", false);
  const person = baum.personen[id];
  const punkte = useMemo(() => (person ? zeitleiste(baum, person, { kinder, geschwister }) : []), [baum, person, kinder, geschwister]);
  if (!person) return <NichtGefunden />;
  const mitDatum = punkte.filter((p) => p.ereignis.datum?.von);
  const ohne = punkte.filter((p) => !p.ereignis.datum?.von);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <div className="flex flex-wrap items-center gap-4">
        <Bildnis person={person} groesse="mittel" />
        <h1 className="min-w-[min(12rem,100%)] flex-1 text-3xl font-semibold sm:text-4xl">Zeitleiste von {kurzName(person)}</h1>
        <Personenwahl ohne={[id]} onWahl={(p) => void navigiere(`/zeitleiste/${p.id}`)} />
      </div>
      <div className="mt-4 flex flex-wrap gap-x-8 print:hidden">
        <Schalter id="kinder" text="Partner und Kinder" an={kinder} onAn={setzeKinder} />
        <Schalter id="geschwister" text="Eltern und Geschwister" an={geschwister} onAn={setzeGeschwister} />
      </div>
      {mitDatum.length ? (
        <ol className="mt-6 border-l-4 border-baumlinie/40">
          {mitDatum.map((p, i) => (
            <Punkt key={p.schluessel} punkt={p} jahr={p.ereignis.datum!.von!.j !== mitDatum[i - 1]?.ereignis.datum!.von!.j ? p.ereignis.datum!.von!.j : undefined} />
          ))}
        </ol>
      ) : (
        <p className="mt-6 text-muted-foreground">Es ist noch kein Ereignis mit Datum eingetragen.</p>
      )}
      {ohne.length > 0 && (
        <>
          <h2 className="mt-8 text-2xl font-semibold">Ohne Datum</h2>
          <ol className="mt-3 border-l-4 border-baumlinie/40">{ohne.map((p) => <Punkt key={p.schluessel} punkt={p} />)}</ol>
        </>
      )}
    </div>
  );
}

function Schalter({ id, text, an, onAn }: { id: string; text: string; an: boolean; onAn: (an: boolean) => void }) {
  return (
    <div className="flex min-h-11 items-center gap-2">
      <Switch id={id} checked={an} onCheckedChange={onAn} />
      <Label htmlFor={id} className="flex min-h-11 items-center text-base">{text}</Label>
    </div>
  );
}

function Punkt({ punkt: { ereignis: e, text, person, alter }, jahr }: { punkt: Zeitpunkt; jahr?: number }) {
  const angaben = [e.datum && zeigeDatum(e.datum), e.ort, alter && !alter.endsWith(" 0 Jahre") && alter !== "0 Jahre" && `mit ${alter.replace("Jahre", "Jahren")}`].filter(Boolean).join(" · ");
  return (
    <li className="relative break-inside-avoid py-2 pl-6 leading-snug">
      <span
        aria-hidden="true"
        className={cn("absolute top-4 -left-[0.6rem] size-4 rounded-full border-2 border-background", person ? "bg-baumlinie" : "bg-primary")}
      />
      {jahr && <p className="font-serif text-xl font-semibold text-primary">{jahr}</p>}
      <p className={person ? undefined : "font-semibold"}>
        {person ? (
          <Link to={`/person/${person.id}`} className="inline-flex min-h-11 items-center underline decoration-border underline-offset-4 outline-none hover:decoration-current focus-visible:ring-[3px] focus-visible:ring-ring">
            {text}
          </Link>
        ) : (
          text
        )}
      </p>
      {angaben && <p className="text-muted-foreground">{angaben}</p>}
      {!person && e.notiz && <p className="whitespace-pre-line text-muted-foreground">{e.notiz}</p>}
    </li>
  );
}
