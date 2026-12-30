import { BookOpenText, Inbox, Network, ScanText, UserPlus, UsersRound } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { AeltesteKarte } from "@/components/AeltesteKarte";
import { ErsteSchritte } from "@/components/ErsteSchritte";
import { Gedenktage } from "@/components/Gedenktage";
import { Logo } from "@/components/Logo";
import { PersonenSuche } from "@/components/PersonenSuche";
import { PersonenZeile } from "@/components/PersonenZeile";
import { PersonAnlegen } from "@/components/PersonAnlegen";
import { Sicherungserinnerung } from "@/components/Sicherungserinnerung";
import { HobbyHinweis } from "@/components/HobbyHinweis";
import { StammpersonDialog } from "@/components/StammpersonDialog";
import { VulgoHinweis } from "@/components/VulgoHinweis";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useVertraute } from "@/lib/vertraute";
import { kurzName, lebenszeile, vollerName } from "@/model/abfragen";
import { titelVon } from "@/model/titel";
import { useStand } from "@/stand/kontext";

/** Ohne diese Zeile sieht die Karte aus wie eine zuletzt angesehene Person. */
const Kennzeichen = () => <span className="block leading-snug font-medium text-muted-foreground">Der Stammbaum beginnt bei</span>;

export function Startseite() {
  const { baum, zuletzt, drive, beispiel } = useStand();
  const antworten = drive?.ergaenzungen.neue ?? 0;
  const vertraute = useVertraute();
  const navigiere = useNavigate();
  const [neu, setzeNeu] = useState(false);
  const [wahl, setzeWahl] = useState(false);
  const stammperson = baum.personen[baum.meta.stammpersonId ?? ""];
  const angesehen = zuletzt.flatMap((id) => baum.personen[id] ?? []);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-6 kompakt:py-5 flach:py-4">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          {/* Am PC steht es schon in der Seitenleiste. */}
          <Logo className="size-12 lg:hidden" />
          <h1 className="min-w-0 text-4xl font-semibold sm:max-lg:text-5xl">{titelVon(baum)}</h1>
        </div>
        <p className="text-lg text-muted-foreground">
          {Object.keys(baum.personen).length} Personen · {Object.keys(baum.familien).length} Familien
        </p>
      </div>

      {antworten > 0 && (
        <p className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border-2 border-primary bg-card p-4 text-lg">
          <Inbox aria-hidden="true" className="size-6 text-primary" />
          {antworten === 1 ? "Eine Antwort von Verwandten ist da." : `${antworten} Antworten von Verwandten sind da.`}
          <Button asChild><Link to="/ergaenzungen">Ansehen</Link></Button>
        </p>
      )}

      {vertraute.map(({ id, name, kurz }) => (
        <p key={id} className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border-2 border-primary bg-card p-4 text-lg">
          <UsersRound aria-hidden="true" className="size-6 shrink-0 text-primary" />
          <span className="min-w-[min(15rem,100%)] flex-1"><strong>Neu von {name}:</strong> {kurz}</span>
          <Button asChild><Link to={`/mitbau/${id}`} aria-label={`Neues von ${name} ansehen`}>Ansehen</Link></Button>
        </p>
      ))}

      {drive?.lesen.auftraege.filter((a) => a.lesung && baum.personen[a.auftrag.personId]).map(({ id, auftrag }) => (
        <p key={id} className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border-2 border-primary bg-card p-4 text-lg">
          <ScanText aria-hidden="true" className="size-6 shrink-0 text-primary" />
          <span className="min-w-[min(15rem,100%)] flex-1">Dein Eintrag zu {kurzName(baum.personen[auftrag.personId]!)} ist gelesen.</span>
          <Button asChild><Link to={`/vorlesen/${auftrag.personId}`}>Ansehen</Link></Button>
        </p>
      ))}

      {drive?.familienlink.geaenderte.map(({ zweig, personen }) => (
        <p key={zweig ?? ""} className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4 text-lg">
          <BookOpenText aria-hidden="true" className="size-6 text-primary" />
          <span className="min-w-[min(15rem,100%)] flex-1">
            {personen.length === 1 ? "Eine Lebensgeschichte wurde" : `${personen.length} Lebensgeschichten wurden`} geändert. Der Familien-Link{zweig && baum.personen[zweig] && ` für den Zweig ${kurzName(baum.personen[zweig])}`} zeigt noch die frühere Fassung.
          </span>
          <Button asChild variant="outline"><Link to={zweig ? `/teilen/${zweig}` : "/teilen"}>Durchsehen</Link></Button>
        </p>
      ))}

      {!beispiel && <ErsteSchritte />}
      {!beispiel && <VulgoHinweis />}
      {!beispiel && <HobbyHinweis />}
      {!beispiel && <Sicherungserinnerung />}

      {/* Darunter steht dieselbe Suche schon oben auf jeder Seite. */}
      <section aria-labelledby="suche" className="mt-5 flex items-start gap-3 kompakt:max-lg:mt-4">
        <h2 id="suche" className="sr-only">Wen suchst du?</h2>
        {/* Am Handy steht das Suchfeld schon ganz oben. */}
        <div className="min-w-0 flex-1 max-lg:hidden"><PersonenSuche merken neu onWahl={(p) => void navigiere(`/person/${p.id}`)} /></div>
        <Button variant="outline" size="lg" className="border-input bg-card max-lg:flex-1 lg:h-auto lg:self-stretch" onClick={() => setzeNeu(true)}>
          <UserPlus aria-hidden="true" />
          Person hinzufügen
        </Button>
      </section>

      <div className={cn("mt-6 grid gap-6 lg:mt-5 lg:gap-4 kompakt:gap-4 kompakt:max-lg:mt-4", angesehen.length > 0 && "md:grid-cols-2 flach:grid-rows-[auto_1fr]")}>
        <section aria-labelledby="stammperson" className="rounded-xl border bg-card p-5 shadow-sm max-md:py-3 lg:p-4 kompakt:p-4 kompakt:max-md:py-2">
          <h2 id="stammperson" className={cn("text-2xl font-semibold", stammperson && "sr-only")}>Stammbaum</h2>
          {stammperson ? (
            <>
              {/* Am Handy eine flache Zeile, die gleich in den Stammbaum führt. */}
              <div className="-mx-2 flex items-center gap-1 md:hidden">
                <Link to={`/baum/${stammperson.id}`} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring">
                  <Bildnis person={stammperson} />
                  <span className="min-w-0 flex-1">
                    <Kennzeichen />
                    <span className="block font-serif text-lg leading-snug font-semibold">{kurzName(stammperson)}</span>
                    <span className="flex items-center gap-1.5 leading-snug font-medium text-primary"><Network aria-hidden="true" className="size-5 shrink-0" />Stammbaum öffnen</span>
                  </span>
                </Link>
              </div>
              {/* Allein in einer Zeile; neben „Zuletzt angesehen“ rutscht der Knopf darunter. */}
              <div className="flex flex-wrap items-center gap-4 max-md:hidden">
                <Link to={`/person/${stammperson.id}`} className="-mx-2 -my-1 flex min-w-[min(18rem,100%)] flex-1 items-center gap-4 rounded-lg px-2 py-1 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring">
                  <Bildnis person={stammperson} groesse="mittel" />
                  <span className="min-w-0">
                    <Kennzeichen />
                    <span className="block font-serif text-xl leading-snug font-semibold">{vollerName(stammperson)}</span>
                    <span className="block text-muted-foreground">{lebenszeile(stammperson, "geburt")}</span>
                  </span>
                </Link>
                <Button asChild className="has-[>svg]:px-3">
                  <Link to={`/baum/${stammperson.id}`}>
                    <Network aria-hidden="true" />
                    Stammbaum öffnen
                  </Link>
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="my-5 text-muted-foreground">Wähle, bei wem der Stammbaum beginnen soll.</p>
              <Button className="mt-auto self-start" onClick={() => setzeWahl(true)}>Person wählen</Button>
            </>
          )}
        </section>

        {angesehen.length > 0 && (
          <section aria-labelledby="zuletzt" className="flach:row-span-2 rounded-xl border bg-card p-5 shadow-sm lg:p-4 kompakt:p-4">
            <h2 id="zuletzt" className="text-2xl font-semibold">Zuletzt angesehen</h2>
            <ul className="-mx-2 mt-2">
              {angesehen.slice(0, 4).map((p) => (
                <li key={p.id}><PersonenZeile person={p} /></li>
              ))}
            </ul>
          </section>
        )}
        {/* Bei wenig Höhe rückt es in die Lücke unter dem Beginn des Stammbaums. */}
        <Gedenktage einspaltig={angesehen.length > 0} className={cn("min-w-0", angesehen.length > 0 && "md:col-span-2 flach:col-span-1 flach:col-start-1 flach:row-start-2")} />
      </div>

      {stammperson && <AeltesteKarte person={stammperson} />}

      {neu && <PersonAnlegen onZu={() => setzeNeu(false)} />}
      <StammpersonDialog offen={wahl} onOffen={setzeWahl} />
    </div>
  );
}
