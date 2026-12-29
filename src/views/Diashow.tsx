import { ArrowLeft, ArrowRight, Maximize, Pause, Play, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate, useParams } from "react-router";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Button } from "@/components/ui/button";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { cn } from "@/lib/utils";
import { lebensjahre, lebenszeile, vollerName } from "@/model/abfragen";
import { anriss, diashow } from "@/model/diashow";
import { hauptfoto } from "@/model/fotos";
import type { Person } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useFoto, useStand } from "@/stand/kontext";

const DAUER = 12_000;

/** Eine Person nach der anderen, groß genug für den Fernseher. Weiter mit Pfeiltaste, Leertaste oder Fernbedienung. */
export function Diashow() {
  const { baum, zuletzt, fotos } = useStand();
  const { id = zuletzt[0] ?? startpersonId(baum) ?? "" } = useParams();
  const navigiere = useNavigate();
  const start = baum.personen[id];
  const anzahlBilder = useSyncExternalStore(fotos.beobachte, () => fotos.alle().length);
  const reihe = useMemo(
    // Kommen Bilder erst nach dem Öffnen an, zählt ihre Zahl als Auslöser.
    () => (start && anzahlBilder >= 0 ? diashow(baum, start, (p) => fotos.hat(hauptfoto(p) ?? "")) : []),
    [baum, start, fotos, anzahlBilder],
  );
  const [aktuell, setzeAktuell] = useState(id);
  const [laeuft, setzeLaeuft] = useState(true);
  const flaeche = useRef<HTMLDivElement>(null);
  const stelle = Math.max(0, reihe.findIndex((p) => p.id === aktuell));
  const person = reihe[stelle];

  const gehe = useCallback(
    (schritt: number) => {
      if (reihe.length) setzeAktuell(reihe[(stelle + schritt + reihe.length) % reihe.length]!.id);
    },
    [reihe, stelle],
  );
  const beende = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    if (window.history.state?.idx > 0) void navigiere(-1);
    else void navigiere("/");
  }, [navigiere]);

  useEffect(() => flaeche.current?.focus(), []);
  useEffect(() => {
    if (!laeuft) return;
    const uhr = setTimeout(() => gehe(1), DAUER);
    return () => clearTimeout(uhr);
  }, [laeuft, gehe]);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") gehe(1);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") gehe(-1);
      else if (e.key === "Escape") beende();
      // Auf einer Schaltfläche löst die Leertaste schon diese aus.
      else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) setzeLaeuft((an) => !an);
      else return;
      if (e.key !== "Escape") e.preventDefault();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [gehe, beende]);

  if (!person) return <NichtGefunden />;
  return (
    <div ref={flaeche} tabIndex={-1} className="fixed inset-0 z-40 flex flex-col bg-background outline-none">
      <h1 className="sr-only">Diashow</h1>
      <Folie key={person.id} person={person} />
      <div className="flex flex-wrap items-center justify-center gap-2 border-t bg-leiste p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button variant="outline" size="icon" className="border-input bg-card" aria-label="Vorige Person" onClick={() => gehe(-1)}><ArrowLeft /></Button>
        <Button variant="outline" className="border-input bg-card" onClick={() => setzeLaeuft(!laeuft)}>
          {laeuft ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {laeuft ? "Anhalten" : "Weiterlaufen"}
        </Button>
        <Button size="icon" aria-label="Nächste Person" onClick={() => gehe(1)}><ArrowRight /></Button>
        <span className="min-w-20 text-center">{stelle + 1} von {reihe.length}</span>
        {document.fullscreenEnabled && (
          <Button variant="outline" size="icon" className="border-input bg-card" aria-label="Ganzer Bildschirm" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}><Maximize /></Button>
        )}
        <Button variant="outline" className="border-input bg-card" onClick={beende}><X aria-hidden="true" />Beenden</Button>
      </div>
    </div>
  );
}

function Folie({ person }: { person: Person }) {
  const foto = useFoto(hauptfoto(person));
  return (
    <section
      tabIndex={0}
      aria-label={vollerName(person)}
      className="flex min-h-0 flex-1 animate-in items-center justify-center gap-6 overflow-y-auto p-5 duration-700 fade-in-0 max-md:flex-col md:gap-[5vw] md:p-[5vw] motion-reduce:animate-none"
    >
      {foto ? (
        <img src={foto} alt="" className="max-h-full min-h-0 max-w-full rounded-2xl object-contain shadow-lg max-md:max-h-[45%] md:max-w-[42vw]" />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "flex size-32 shrink-0 items-center justify-center border-4 font-serif text-6xl font-semibold md:size-[24vw] md:text-[10vw]",
            geschlechtsfarbe(person.geschlecht),
            person.geschlecht === "w" ? "rounded-full" : "rounded-[28%]",
          )}
        >
          {(person.vorname || person.nachname || "?").charAt(0).toUpperCase()}
        </span>
      )}
      <div className="max-w-3xl min-w-0 max-md:text-center">
        <h2 className="text-3xl leading-tight font-semibold wrap-break-word md:text-[clamp(2rem,4vw,5rem)] md:leading-tight">{vollerName(person)}</h2>
        <p className="mt-2 text-xl text-muted-foreground md:text-[clamp(1.2rem,1.8vw,2.4rem)] md:leading-snug">{lebensjahre(person)}</p>
        <p className="mt-1 md:text-[clamp(1rem,1.4vw,2rem)] md:leading-snug">{lebenszeile(person, "geburt")}</p>
        {person.notiz && <p className="mt-5 font-serif text-lg leading-relaxed md:text-[clamp(1.1rem,1.7vw,2.4rem)] md:leading-relaxed">{anriss(person.notiz)}</p>}
      </div>
    </section>
  );
}
