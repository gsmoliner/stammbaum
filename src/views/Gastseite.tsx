import { GalleryHorizontalEnd, Network, UserRound, UsersRound, Waypoints } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { Gedenktage } from "@/components/Gedenktage";
import { Logo } from "@/components/Logo";
import { Neuigkeiten } from "@/components/Neuigkeiten";
import { PersonenSuche } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { gastImFenster, merkeIch } from "@/lib/gast";
import { istVerstorben, kurzName } from "@/model/abfragen";
import { zeigeZeitpunkt } from "@/model/datum";
import { titelVon } from "@/model/titel";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

const kannGastSein = (p: Person) => !istVerstorben(p);

/** Startseite für Gäste: zuerst fragen, wer sie sind, dann führen alle Wege von ihrem Platz aus. */
export function Gastseite() {
  const { baum, gast } = useStand();
  const navigiere = useNavigate();
  const [ich, setzeIch] = useState(() => gastImFenster()?.ich);
  const [ueberspringe, setzeUeberspringe] = useState(false);
  const person = ich ? baum.personen[ich] : undefined;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <div className="flex items-center gap-3">
        <Logo className="size-12 lg:hidden" />
        <h1 className="min-w-0 text-4xl font-semibold sm:text-5xl">{person ? `Hallo ${person.rufname ?? person.vorname}!` : titelVon(baum)}</h1>
      </div>
      <p className="mt-2 text-lg text-muted-foreground">
        {person && `${titelVon(baum)} · `}{Object.keys(baum.personen).length} Personen
        {gast && ` · Stand: ${zeigeZeitpunkt(gast.zeit)}`}
      </p>

      {gast?.mitbau && (
        <section aria-labelledby="mitbauen" className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <h2 id="mitbauen" className="text-2xl font-semibold">Hallo {gast.mitbau.name}, bau mit!</h2>
          <p className="mt-1">Tippe im Stammbaum auf eine Person und dann auf „+“, um Eltern, Partner oder Kinder einzutragen, auch mit Fotos. An neuen Personen kannst du gleich weiterbauen.</p>
          <p className="mt-1 text-muted-foreground">Neues steht gestrichelt da, bis es in der Familie jemand durchgesehen hat. Gib diesen Link bitte nicht weiter: Er zeigt auch Geburtsdaten und Orte von Lebenden.</p>
          <Button asChild className="mt-3"><Link to={person ? `/baum/${person.id}` : "/baum"}><Network aria-hidden="true" />Stammbaum öffnen</Link></Button>
        </section>
      )}

      {person ? (
        <section aria-labelledby="ich" className="mt-8 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <h2 id="ich" className="text-2xl font-semibold">Dein Platz in der Familie</h2>
          <div className="my-4 flex items-center gap-4">
            <Bildnis person={person} groesse="mittel" />
            <p className="font-serif text-xl font-semibold">{kurzName(person)}</p>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:grid">
            <Button asChild><Link to={`/baum/${person.id}`}><Network aria-hidden="true" />Mein Stammbaum</Link></Button>
            <Button asChild variant="outline"><Link to={`/verwandt/${person.id}/-`}><Waypoints aria-hidden="true" />Wie bin ich verwandt mit …?</Link></Button>
            <Button asChild variant="outline"><Link to={`/diashow/${person.id}`}><GalleryHorizontalEnd aria-hidden="true" />Diashow</Link></Button>
            <Button variant="ghost" onClick={() => { merkeIch(undefined); setzeIch(undefined); }}><UserRound aria-hidden="true" />Das bin ich nicht</Button>
          </div>
        </section>
      ) : (
        !ueberspringe && (
          <section aria-labelledby="wer" className="mt-8 rounded-xl border-2 border-primary bg-card p-5 shadow-sm kompakt:p-4">
            <h2 id="wer" className="text-2xl font-semibold">Wer bist du?</h2>
            <p className="mt-1 mb-4">Such deinen Namen, dann beginnt der Stammbaum bei dir.</p>
            <PersonenSuche
              passt={kannGastSein}
              onWahl={(p) => {
                merkeIch(p.id);
                setzeIch(p.id);
                void navigiere(`/baum/${p.id}`);
              }}
            />
            <Button variant="ghost" className="mt-3 px-2" onClick={() => setzeUeberspringe(true)}>Ich stehe nicht drin oder schaue nur</Button>
          </section>
        )
      )}

      {!person && ueberspringe && (
        <section aria-labelledby="umsehen" className="mt-8 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <h2 id="umsehen" className="text-2xl font-semibold">Schau dich um</h2>
          <p className="mt-1 mb-4">Im Stammbaum kommst du mit einem Tipp auf einen Namen immer weiter.</p>
          <div className="flex flex-wrap gap-2 max-sm:grid">
            <Button asChild><Link to="/baum"><Network aria-hidden="true" />Zum Stammbaum</Link></Button>
            <Button asChild variant="outline"><Link to="/personen"><UsersRound aria-hidden="true" />Alle Personen</Link></Button>
            <Button variant="ghost" onClick={() => setzeUeberspringe(false)}><UserRound aria-hidden="true" />Doch meinen Namen suchen</Button>
          </div>
        </section>
      )}
      {/* Am Handy steht dieselbe Suche schon in der Kopfzeile. */}
      {(person || ueberspringe) && (
        <section aria-labelledby="suche" className="mt-8 max-lg:hidden">
          <h2 id="suche" className="mb-3 text-2xl font-semibold">Wen suchst du?</h2>
          <PersonenSuche merken onWahl={(p) => void navigiere(`/person/${p.id}`)} />
        </section>
      )}
      <Neuigkeiten />
      <Gedenktage className="mt-6 lg:mt-4 kompakt:mt-4" />
    </div>
  );
}
