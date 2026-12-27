import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { holeTresor, LinkUngueltig } from "@/drive/familienlink";
import { raeumeBeitraegeAuf, vergissBeitraege } from "@/lib/beitraege";
import { gastAmGeraet, gastImFenster, merkeGast, vergissGast } from "@/lib/gast";
import { entpacke, NeuereFassung, type Paket } from "@/lib/paket";
import { FalschesPasswort, oeffneTresor } from "@/lib/tresor";
import type { Stammbaum } from "@/model/typen";
import type { Stand } from "@/stand/kontext";
import { Fotos } from "@/speicher/fotos";
import { StandAnbieter } from "@/stand/StandAnbieter";

interface Props {
  dateiId: string;
  /** Zurück zum gewöhnlichen Beginn der App. */
  onVerlassen: () => void;
  children: ReactNode;
}

/** Öffnet einen Familien-Link: Passwort fragen, entschlüsseln, zum Lesen anzeigen. Ohne Google-Anmeldung. */
export function Gast({ dateiId, onVerlassen, children }: Props) {
  const navigiere = useNavigate();
  const [offen, setzeOffen] = useState<{ baum: Stammbaum; fotos: Fotos; gast: NonNullable<Stand["gast"]> }>();
  const [passwort, setzePasswort] = useState("");
  const [merken, setzeMerken] = useState(true);
  const [wartet, setzeWartet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const tresor = useRef<Uint8Array<ArrayBuffer>>(undefined);

  const oeffne = async (mit: string, dauerhaft: boolean) => {
    setzeWartet(true);
    setzeFehler("");
    try {
      tresor.current ??= await holeTresor(dateiId);
      const paket = entpacke(await oeffneTresor(tresor.current, mit));
      const bekannt = [gastImFenster(), gastAmGeraet()].find((g) => g?.dateiId === dateiId);
      merkeGast({ dateiId, passwort: mit, ich: bekannt?.ich }, dauerhaft);
      const { baum, zeit, schlitz, erledigt, neuigkeiten, mitbau } = paket;
      raeumeBeitraegeAuf(erledigt);
      setzeOffen({ baum, fotos: await fotosAus(paket), gast: { zeit, schlitz, neuigkeiten, mitbau } });
      if (window.location.hash.startsWith("#/f/")) void navigiere("/", { replace: true });
    } catch (e) {
      setzeFehler(
        e instanceof FalschesPasswort ? "Dieses Passwort passt nicht. Bitte prüfe die Schreibweise."
        : e instanceof LinkUngueltig ? "Dieser Link gilt nicht mehr. Bitte frag in der Familie nach einem neuen."
        : e instanceof NeuereFassung ? "Bitte lade die Seite neu, es gibt eine neuere Fassung der App."
        : "Der Stammbaum ist gerade nicht erreichbar. Bitte versuche es später noch einmal.",
      );
    }
    setzeWartet(false);
  };

  // Schon einmal geöffnet: gleich wieder anzeigen.
  const beginn = useRef(oeffne);
  useEffect(() => {
    const [fenster, geraet] = [gastImFenster(), gastAmGeraet()];
    const bekannt = [fenster, geraet].find((g) => g?.dateiId === dateiId && g.passwort);
    if (bekannt) void beginn.current(bekannt.passwort!, geraet?.passwort === bekannt.passwort);
  }, [dateiId]);

  const verlasse = () => {
    vergissBeitraege();
    vergissGast();
    onVerlassen();
  };
  if (offen) {
    return (
      <StandAnbieter key={dateiId} anfang={offen.baum} fotos={offen.fotos} gast={offen.gast} onWechsel={verlasse}>
        {children}
      </StandAnbieter>
    );
  }
  const sende = (e: FormEvent) => {
    e.preventDefault();
    if (passwort.trim()) void oeffne(passwort, merken);
  };
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12 sm:px-8 lg:py-20">
      <Logo className="mb-5 size-20" />
      <h1 className="text-4xl font-semibold sm:text-5xl">Willkommen in der Familie</h1>
      <p className="mt-3 text-lg">Jemand teilt einen Stammbaum mit dir. Gib das Passwort ein, das du dazu bekommen hast.</p>
      <form onSubmit={sende} className="mt-8 grid gap-4 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
        <div className="grid gap-1.5">
          <Label htmlFor="passwort">Passwort</Label>
          <Input id="passwort" value={passwort} onChange={(e) => setzePasswort(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-describedby="passwort-hinweis" />
          <p id="passwort-hinweis" className="text-muted-foreground">Groß- und Kleinschreibung sowie Bindestriche sind egal.</p>
        </div>
        <Label htmlFor="merken" className="min-h-11 text-base font-normal">
          <input id="merken" type="checkbox" className="size-5 accent-primary" checked={merken} onChange={(e) => setzeMerken(e.target.checked)} />
          Auf diesem Gerät merken
        </Label>
        <Button type="submit" size="lg" disabled={wartet}>{wartet ? "Wird geöffnet …" : "Stammbaum öffnen"}</Button>
        {fehler && <p role="alert" className="font-medium text-destructive">{fehler}</p>}
      </form>
      <Button variant="ghost" className="mt-4 px-2" onClick={verlasse}>Zum eigenen Stammbaum</Button>
      <DatenschutzLink className="mt-4" />
    </main>
  );
}

async function fotosAus({ fotos }: Paket): Promise<Fotos> {
  const lager = new Fotos();
  await lager.lege([...fotos].map(([id, klein]) => ({ id, klein, offen: false })));
  return lager;
}
