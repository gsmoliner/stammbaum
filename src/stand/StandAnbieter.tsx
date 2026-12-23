import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { KonfliktDialog } from "@/components/KonfliktDialog";
import type { Hinweis } from "@/gedcom/import";
import type { Urheber } from "@/model/bearbeiten";
import type { Stammbaum } from "@/model/typen";
import { pruefliste } from "@/speicher/browser";
import type { Schreiber, Speicherstand } from "@/speicher/schreiber";
import { StandKontext, type Stand } from "@/stand/kontext";

interface Props {
  anfang: Stammbaum;
  offen?: Hinweis[];
  /** Fehlt beim Beispiel: Dann bleibt alles im Arbeitsspeicher. */
  schreiber?: Schreiber;
  onWechsel: () => void;
  onNeuLaden?: () => void;
  children: ReactNode;
}

interface Zustand {
  baum: Stammbaum;
  hinweise: Hinweis[];
  vorher?: { baum: Stammbaum; hinweise?: Hinweis[] };
  text?: string;
}

const KEINE: Hinweis[] = [];

// Bis zur Anmeldung bei Google ist nicht bekannt, wer gerade bearbeitet.
const urheber = (): Urheber => ({ von: "lokal", zeit: new Date().toISOString() });

/** Hält den geöffneten Stammbaum und reicht jede Änderung an den Schreiber weiter. */
export function StandAnbieter({ anfang, offen = KEINE, schreiber, onWechsel, onNeuLaden, children }: Props) {
  const [stand, setzeStand] = useState<Zustand>({ baum: anfang, hinweise: offen });
  const [zuletzt, setzeZuletzt] = useState<string[]>([]);
  const [speicherstand, setzeSpeicherstand] = useState<Speicherstand>("gespeichert");
  const gesichert = useRef({ baum: anfang, hinweise: offen });

  useEffect(() => {
    schreiber?.beobachte(setzeSpeicherstand);
    return () => schreiber?.beobachte(() => {});
  }, [schreiber]);

  useEffect(() => {
    if (!schreiber) return;
    if (gesichert.current.baum !== stand.baum) schreiber.speichere(stand.baum);
    // Die Prüfliste ist nur eine Arbeitshilfe; ein Fehler dabei soll nicht wie Datenverlust aussehen.
    if (gesichert.current.hinweise !== stand.hinweise) pruefliste.speichere(stand.hinweise).catch(() => {});
    gesichert.current = { baum: stand.baum, hinweise: stand.hinweise };
  }, [schreiber, stand.baum, stand.hinweise]);

  useEffect(() => {
    if (speicherstand === "gespeichert") return;
    const warne = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warne);
    return () => window.removeEventListener("beforeunload", warne);
  }, [speicherstand]);

  const aendere = useCallback<Stand["aendere"]>((text, wandle) => {
    const wer = urheber();
    setzeStand(({ baum, hinweise }) => ({ baum: wandle(baum, wer), hinweise, vorher: { baum }, text }));
  }, []);

  const ersetze = useCallback<Stand["ersetze"]>((text, baum, hinweise) => {
    setzeStand((s) => ({ baum, hinweise, vorher: { baum: s.baum, hinweise: s.hinweise }, text }));
  }, []);

  const rueckgaengig = useCallback(() => {
    setzeStand((s) => (s.vorher ? { baum: s.vorher.baum, hinweise: s.vorher.hinweise ?? s.hinweise } : s));
  }, []);

  const hakeAb = useCallback<Stand["hakeAb"]>((hinweis) => {
    setzeStand((s) => ({ ...s, hinweise: s.hinweise.filter((h) => h !== hinweis) }));
  }, []);

  const merkeAngesehen = useCallback((id: string) => {
    setzeZuletzt((alt) => (alt[0] === id ? alt : [id, ...alt.filter((x) => x !== id)].slice(0, 6)));
  }, []);

  const wert = useMemo<Stand>(
    () => ({
      baum: stand.baum,
      letzteAenderung: stand.vorher && stand.text,
      aendere,
      ersetze,
      rueckgaengig,
      urheber,
      hinweise: stand.hinweise,
      hakeAb,
      zuletzt: zuletzt.filter((id) => id in stand.baum.personen),
      merkeAngesehen,
      beispiel: !schreiber,
      wechsle: onWechsel,
      speicherstand,
      speichereNochmal: () => schreiber?.nochmal(),
    }),
    [stand, zuletzt, aendere, ersetze, rueckgaengig, hakeAb, merkeAngesehen, schreiber, onWechsel, speicherstand],
  );
  return (
    <StandKontext value={wert}>
      {children}
      <KonfliktDialog
        offen={speicherstand === "konflikt"}
        baum={stand.baum}
        onAndere={() => onNeuLaden?.()}
        onEigene={() => void schreiber?.ersetzeAndereFassung()}
      />
    </StandKontext>
  );
}
