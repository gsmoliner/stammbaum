import { Inbox, Network, UserPlus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { AeltesteKarte } from "@/components/AeltesteKarte";
import { Gedenktage } from "@/components/Gedenktage";
import { PersonenSuche, SuchDialog } from "@/components/PersonenSuche";
import { PersonenZeile } from "@/components/PersonenZeile";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Sicherungserinnerung } from "@/components/Sicherungserinnerung";
import { Button } from "@/components/ui/button";
import { lebenszeile, vollerName } from "@/model/abfragen";
import { useStand } from "@/stand/kontext";

export function Startseite() {
  const { baum, zuletzt, aendere, drive, beispiel } = useStand();
  const antworten = drive?.ergaenzungen.neue ?? 0;
  const navigiere = useNavigate();
  const [neu, setzeNeu] = useState(false);
  const [wahl, setzeWahl] = useState(false);
  const stammperson = baum.personen[baum.meta.stammpersonId ?? ""];
  const angesehen = zuletzt.flatMap((id) => baum.personen[id] ?? []);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-14">
      <h1 className="text-4xl font-semibold sm:text-5xl">{baum.meta.titel}</h1>
      <p className="mt-2 text-lg text-muted-foreground">
        {Object.keys(baum.personen).length} Personen · {Object.keys(baum.familien).length} Familien
      </p>

      {antworten > 0 && (
        <p className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border-2 border-primary bg-card p-4 text-lg">
          <Inbox aria-hidden="true" className="size-6 text-primary" />
          {antworten === 1 ? "Eine Antwort von Verwandten ist da." : `${antworten} Antworten von Verwandten sind da.`}
          <Button asChild><Link to="/ergaenzungen">Ansehen</Link></Button>
        </p>
      )}

      {!beispiel && <Sicherungserinnerung />}

      <section aria-labelledby="suche" className="mt-8">
        <h2 id="suche" className="mb-3 text-2xl font-semibold">Wen suchst du?</h2>
        <PersonenSuche merken onWahl={(p) => void navigiere(`/person/${p.id}`)} />
      </section>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section aria-labelledby="stammperson" className="flex flex-col rounded-xl border bg-card p-5 shadow-sm">
          <h2 id="stammperson" className="text-2xl font-semibold">Stammbaum</h2>
          {stammperson ? (
            <>
              <div className="my-5 flex items-center gap-4">
                <Bildnis person={stammperson} groesse="mittel" />
                <div>
                  <p className="font-serif text-xl leading-snug font-semibold">{vollerName(stammperson)}</p>
                  <p className="text-muted-foreground">{lebenszeile(stammperson, "geburt")}</p>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Button asChild>
                  <Link to={`/baum/${stammperson.id}`}>
                    <Network aria-hidden="true" />
                    Stammbaum öffnen
                  </Link>
                </Button>
                <Button variant="outline" onClick={() => setzeWahl(true)}>Andere Person</Button>
              </div>
            </>
          ) : (
            <>
              <p className="my-5 text-muted-foreground">Wähle, bei wem der Stammbaum beginnen soll.</p>
              <Button className="mt-auto self-start" onClick={() => setzeWahl(true)}>Person wählen</Button>
            </>
          )}
        </section>

        <section aria-labelledby="zuletzt" className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 id="zuletzt" className="text-2xl font-semibold">Zuletzt angesehen</h2>
          {angesehen.length ? (
            <ul className="-mx-2 mt-3">
              {angesehen.slice(0, 4).map((p) => (
                <li key={p.id}><PersonenZeile person={p} /></li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-muted-foreground">Hier findest du die Personen wieder, die du geöffnet hast.</p>
          )}
        </section>
      </div>

      <Gedenktage />
      {stammperson && <AeltesteKarte person={stammperson} />}

      <Button variant="outline" size="lg" className="mt-6 w-full border-input bg-card sm:w-auto" onClick={() => setzeNeu(true)}>
        <UserPlus aria-hidden="true" />
        Person hinzufügen
      </Button>

      {neu && <PersonHinzufuegen onZu={() => setzeNeu(false)} onFertig={(p) => void navigiere(`/person/${p.id}`)} />}
      <SuchDialog
        titel="Stammperson wählen"
        hinweis="Bei dieser Person beginnt der Stammbaum."
        offen={wahl}
        onOffen={setzeWahl}
        onWahl={(p) =>
          aendere(`${vollerName(p)} ist jetzt Stammperson`, (stand) => ({
            ...stand,
            meta: { ...stand.meta, stammpersonId: p.id },
          }))
        }
      />
    </div>
  );
}
