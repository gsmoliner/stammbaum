import { Inbox, Share2, UserPlus } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Kasten } from "@/components/Kasten";
import { PersonenSuche } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import type { Familienlink } from "@/drive/familienlink";
import { kurzName } from "@/model/abfragen";
import type { DriveZugang } from "@/stand/kontext";
import { useStand } from "@/stand/kontext";

/** Alle Wege, andere dazuzuholen, auf einer Seite: ansehen, beitragen, gemeinsam bearbeiten. */
export function Zusammen() {
  const { drive, beispiel } = useStand();
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Teilen und mitarbeiten</h1>
      <p className="mt-2 text-lg">Was soll die Familie tun können?</p>
      {drive?.geteiltVon ? (
        <Kasten titel="Nur der Eigentümer kann teilen"><p>Dieser Stammbaum gehört {drive.geteiltVon}.</p></Kasten>
      ) : drive && verbunden ? (
        <Wege alle={drive.familienlink.alle} />
      ) : (
        <Kasten titel="Zuerst mit Google verbinden">
          <p>{beispiel ? "Das Beispiel lässt sich nicht teilen." : "Zum Teilen muss der Stammbaum in deinem Google Drive liegen."}</p>
          {drive && <Button className="mt-4" onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>Mit Google verbinden</Button>}
        </Kasten>
      )}
    </div>
  );
}

function Wege({ alle }: { alle: DriveZugang["familienlink"]["alle"] }) {
  const { baum } = useStand();
  const navigiere = useNavigate();
  const [links, setzeLinks] = useState<Familienlink[]>([]);
  // Nur einmal laden; `alle` ist bei jeder Änderung am Stammbaum eine neue Funktion.
  const [laden] = useState(() => alle);
  useEffect(() => {
    // Ohne die Liste geht alles andere weiter; jeder Link ist auch auf seiner eigenen Seite zu finden.
    laden().then(setzeLinks).catch(() => {});
  }, [laden]);
  const zweige = links.flatMap((l) => l.zweig?.personId ?? []);
  const mitbauende = links.flatMap((l) => l.mitbau ?? []);
  return (
    <>
      <Kasten titel="Nur ansehen">
        <Weg titel="Familien-Link" text="Zeigt den Stammbaum der ganzen Familie, mit Passwort und ohne Google-Konto.">
          <Button asChild><Link to="/teilen"><Share2 aria-hidden="true" />Zum Familien-Link</Link></Button>
        </Weg>
        <Weg titel="Nur einen Zweig teilen" text="Ein eigener Link für eine Person und ihre Nachkommen.">
          <PersonenSuche onWahl={(p) => void navigiere(`/teilen/${p.id}`)} platzhalter="Zweig ab …" />
          <Liste titel="Schon geteilte Zweige" punkte={zweige.map((id) => ({ ziel: `/teilen/${id}`, name: baum.personen[id] ? kurzName(baum.personen[id]) : "Gelöschte Person" }))} />
        </Weg>
      </Kasten>
      <Kasten titel="Etwas beitragen">
        <p>In den Stammbaum kommt nur, was du vorher durchgesehen hast.</p>
        <Weg titel="Um Ergänzung bitten" text="Jemand füllt ein kurzes Formular zu einer Person aus.">
          <PersonenSuche onWahl={(p) => void navigiere(`/bitten/${p.id}`)} platzhalter="Fragen zu …" />
          <Button asChild variant="ghost" className="mt-1 -ml-2 px-2 text-primary"><Link to="/ergaenzungen"><Inbox aria-hidden="true" />Alle Bitten ansehen</Link></Button>
        </Weg>
        <Weg titel="Mitbau-Link" text="Für jemanden, dem du vertraust: trägt ganze Zweige samt Fotos ein, ohne Google-Konto.">
          <Button asChild variant="outline"><Link to="/teilen/mitbau/neu"><UserPlus aria-hidden="true" />Neuer Mitbau-Link</Link></Button>
          <Liste titel="Schon erstellte Mitbau-Links" punkte={mitbauende.map(({ id, name }) => ({ ziel: `/teilen/mitbau/${id}`, name: `Mitbau-Link für ${name}` }))} />
        </Weg>
      </Kasten>
      <Kasten titel="Gemeinsam bearbeiten">
        <p className="mb-3">Wer eingeladen ist, meldet sich mit dem eigenen Google-Konto an, sieht alles und kann alles ändern.</p>
        <Button asChild variant="outline"><Link to="/bearbeiter"><UserPlus aria-hidden="true" />Bearbeiter einladen</Link></Button>
      </Kasten>
    </>
  );
}

function Weg({ titel, text, children }: { titel: string; text: string; children: ReactNode }) {
  return (
    <div className="not-first-of-type:mt-5 not-first-of-type:border-t not-first-of-type:pt-5 [p+&]:mt-4">
      <h3 className="font-serif text-xl font-semibold">{titel}</h3>
      <p className="mt-1 mb-3">{text}</p>
      {children}
    </div>
  );
}

function Liste({ titel, punkte }: { titel: string; punkte: { ziel: string; name: string }[] }) {
  if (!punkte.length) return null;
  return (
    <>
      <h4 className="mt-3 font-semibold">{titel}</h4>
      <ul>
        {punkte.map(({ ziel, name }) => (
          <li key={ziel}><Link to={ziel} className="flex min-h-11 items-center text-primary underline underline-offset-4">{name}</Link></li>
        ))}
      </ul>
    </>
  );
}
