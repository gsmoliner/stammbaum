import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";
import { beobachte, neueSeite } from "@/lib/beobachten";
import { merke, schalteMitschrift, sende, useEinstellung, waehleStammbaum } from "@/lib/nutzung";
import { seitenname } from "@/model/nutzung";
import { useStand } from "@/stand/kontext";

/** Kostenlos sind 1.000 Speichervorgänge am Tag für alles zusammen, was im Briefkasten liegt. */
const TAKT = 5 * 60_000;

/** Beobachtet, wie die App benutzt wird. Ob mitgeschrieben wird, entscheidet `merke` (src/lib/nutzung.ts). */
export function Mitschrift() {
  const { drive, beispiel, gast } = useStand();
  const { key, pathname } = useLocation();
  const art = useNavigationType();
  const eigener = !!drive?.email && !drive.geteiltVon && !beispiel && !gast;
  const an = !!useEinstellung()?.an && eigener;

  useEffect(() => {
    schalteMitschrift(eigener);
    return () => schalteMitschrift(false);
  }, [eigener]);

  const dateiId = drive?.dateiId;
  useEffect(() => {
    void waehleStammbaum(dateiId);
    return () => void waehleStammbaum(undefined);
  }, [dateiId]);

  // Vor den Seiten, damit das Öffnen der App davor steht.
  useEffect(() => (an ? beobachte() : undefined), [an]);

  const hier = useRef("");
  const besucht = useRef(new Map<string, number>());
  useEffect(() => {
    if (!an) return;
    // Einstellungen und Abschnitte einer Seite stehen hinter dem Pfad; ihr Wechsel ist keine neue Seite.
    if (hier.current === pathname) return neueSeite();
    hier.current = pathname;
    const nummern = besucht.current;
    const erste = !nummern.size;
    if (!nummern.has(pathname)) nummern.set(pathname, nummern.size + 1);
    // Die laufende Nummer zeigt, ob jemand zur selben Person zurückkehrt, ohne zu verraten, zu welcher.
    merke("seite", seitenname(pathname), { n: nummern.get(pathname)!, ...(art === "POP" && !erste && { r: 1 as const }) });
    neueSeite();
    // Auch dieselbe Seite mit einer anderen Person ist ein Schritt.
  }, [an, key, pathname, art]);

  useEffect(() => {
    if (!drive) return;
    void sende();
    const takt = setInterval(() => void sende(), TAKT);
    const sicht = () => void (document.visibilityState === "hidden" && sende(true));
    document.addEventListener("visibilitychange", sicht);
    return () => {
      clearInterval(takt);
      document.removeEventListener("visibilitychange", sicht);
    };
    // Nur, ob es Google Drive gibt; das Objekt selbst wechselt ständig.
  }, [!drive]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
