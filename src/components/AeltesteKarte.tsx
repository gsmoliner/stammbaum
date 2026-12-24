import { useMemo } from "react";
import { Link } from "react-router";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { kurzName } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { aeltesteVorfahren, ahnenname, type Aeltester } from "@/model/verwandtschaft";
import { useStand } from "@/stand/kontext";

/** Startseite: wie weit der Stammbaum der Stammperson zurückreicht. */
export function AeltesteKarte({ person }: { person: Person }) {
  const { baum } = useStand();
  const { fruehester, weitester } = useMemo(() => aeltesteVorfahren(baum, person), [baum, person]);
  if (!weitester) return null;
  const einer = !fruehester || fruehester.person === weitester.person;
  return (
    <section aria-labelledby="aelteste" className="mt-6 lg:mt-4 kompakt:mt-4 rounded-xl border bg-card p-5 shadow-sm lg:p-4 kompakt:p-4">
      <h2 id="aelteste" className="text-2xl font-semibold">Älteste bekannte Vorfahren</h2>
      <p className="text-muted-foreground">Von {kurzName(person)} aus gerechnet</p>
      <div className="-mx-2 mt-2">
        {einer ? <Zeile wer={weitester} /> : <><Zeile wer={fruehester} titel="Am frühesten geboren" /><Zeile wer={weitester} titel="Am weitesten zurück" /></>}
      </div>
      <Button asChild variant="outline" className="mt-2 border-input bg-card">
        <Link to={`/aelteste/${person.id}`}>Weg dorthin zeigen</Link>
      </Button>
    </section>
  );
}

function Zeile({ wer: { person, generationen }, titel }: { wer: Aeltester; titel?: string }) {
  return (
    <>
      {titel && <h3 className="mt-3 px-2 font-sans font-semibold text-muted-foreground">{titel}</h3>}
      <PersonenZeile person={person} zusatz={`${ahnenname([person], generationen)}, ${generationen} ${generationen === 1 ? "Generation" : "Generationen"} zurück`} />
    </>
  );
}
