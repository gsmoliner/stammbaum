import { useMemo } from "react";
import { useNavigate, useParams } from "react-router";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { Ahnenreihe } from "@/components/Verwandtschaftsbild";
import { kurzName } from "@/model/abfragen";
import { startpersonId } from "@/model/uebersicht";
import { aeltesteVorfahren, ahnenname, type Aeltester, type Seite } from "@/model/verwandtschaft";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

const SEITEN: Record<Seite, string> = { alle: "Alle", vater: "Seite des Vaters", mutter: "Seite der Mutter" };

/** Wie weit der Stammbaum zurückreicht, mit dem Weg dorthin. */
export function Aelteste() {
  const { baum } = useStand();
  const { id = startpersonId(baum) ?? "" } = useParams();
  const navigiere = useNavigate();
  const [seite, setzeSeite] = useGemerkt<Seite>("seite", "alle");
  const person = baum.personen[id];
  const gefunden = useMemo(() => person && aeltesteVorfahren(baum, person, seite), [baum, person, seite]);
  if (!person || !gefunden) return <NichtGefunden />;
  const { fruehester, weitester, gleichWeit } = gefunden;
  const einer = fruehester && fruehester.person === weitester?.person;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="min-w-[min(12rem,100%)] flex-1 text-3xl font-semibold sm:text-4xl">Älteste Vorfahren von {kurzName(person)}</h1>
        <Personenwahl ohne={[id]} onWahl={(p) => void navigiere(`/aelteste/${p.id}`)} />
      </div>
      <div role="group" aria-label="Welche Seite der Familie" className="mt-4 flex flex-wrap gap-2 print:hidden">
        {(Object.keys(SEITEN) as Seite[]).map((s) => (
          <Button key={s} variant={s === seite ? "default" : "outline"} aria-pressed={s === seite} className={s === seite ? undefined : "border-input bg-card"} onClick={() => setzeSeite(s)}>
            {SEITEN[s]}
          </Button>
        ))}
      </div>
      {!weitester && <p className="mt-6 text-lg">Auf dieser Seite sind keine Eltern eingetragen.</p>}
      {fruehester && (
        <Abschnitt titel={einer ? "Am frühesten geboren und am weitesten zurück" : "Am frühesten geboren"} aeltester={fruehester} gleichWeit={einer ? gleichWeit : 0} />
      )}
      {weitester && !einer && <Abschnitt titel="Am weitesten zurück" aeltester={weitester} gleichWeit={gleichWeit} />}
      {weitester && !fruehester && <p className="mt-4 text-muted-foreground">Bei keinem Vorfahren ist ein Geburtsjahr eingetragen.</p>}
    </div>
  );
}

function Abschnitt({ titel, aeltester: { person, generationen, weg }, gleichWeit }: { titel: string; aeltester: Aeltester; gleichWeit: number }) {
  return (
    <section aria-label={titel} className="mt-8">
      <h2 className="text-2xl font-semibold">{titel}</h2>
      <p className="mt-1 text-lg">
        {kurzName(person)} · {ahnenname([person], generationen)}, {generationen === 1 ? "1 Generation" : `${generationen} Generationen`} zurück
      </p>
      {gleichWeit > 0 && (
        <p className="text-muted-foreground">
          {gleichWeit === 1 ? "Noch eine Person ist" : `Noch ${gleichWeit} Personen sind`} aus derselben Generation bekannt.
        </p>
      )}
      <Ahnenreihe weg={weg} />
    </section>
  );
}
