import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useLocation } from "react-router";
import { KonfliktDialog } from "@/components/KonfliktDialog";
import { StreitDialog } from "@/components/StreitDialog";
import type { Abgleich } from "@/drive/abgleich";
import { keinFormularOffen, useDrive } from "@/drive/useDrive";
import type { Hinweis } from "@/gedcom/import";
import { liesAngesehen, schreibeAngesehen } from "@/lib/angesehen";
import { verlassenErlaubt } from "@/lib/verlassen";
import type { Urheber } from "@/model/bearbeiten";
import { raeumeAuf } from "@/model/papierkorb";
import type { Stammbaum } from "@/model/typen";
import { protokolliere } from "@/model/verlauf";
import { fuehreZusammen, ZWEI_FENSTER, type Streitfall, type Wahl } from "@/model/zusammenfuehren";
import { liesFensterstand, pruefliste, type Fensterstand } from "@/speicher/browser";
import type { Fotos } from "@/speicher/fotos";
import type { Schreiber, Speicherstand } from "@/speicher/schreiber";
import { StandKontext, type Geloescht, type Stand } from "@/stand/kontext";

interface Props {
  anfang: Stammbaum;
  offen?: Hinweis[];
  /** Fehlt beim Beispiel: Dann bleibt alles im Arbeitsspeicher. */
  schreiber?: Schreiber;
  abgleich?: Abgleich;
  fotos: Fotos;
  /** Nur lesen, über den Familien-Link. */
  gast?: Stand["gast"];
  onWechsel: () => void;
  onNeuLaden?: () => void;
  children: ReactNode;
}

interface Zustand {
  baum: Stammbaum;
  hinweise: Hinweis[];
  vorher?: { baum: Stammbaum; hinweise?: Hinweis[] };
  text?: string;
  geloescht?: Geloescht;
  /** Aus einem anderen Fenster übernommen: Dieser Stand liegt schon im Browser, `baum` ist er selbst oder baut darauf auf. */
  dort?: Fensterstand;
}

const KEINE: Hinweis[] = [];

/** Ein offenes Formular oder Fenster rechnet noch mit dem alten Stand; was es speichert, wird danach zusammengeführt. */
const darfTauschen = () => keinFormularOffen() && !document.querySelector("[role=dialog], [role=alertdialog]");

/** Hält den geöffneten Stammbaum und reicht jede Änderung an den Schreiber weiter. */
export function StandAnbieter({ anfang, offen = KEINE, schreiber, abgleich, fotos, gast, onWechsel, onNeuLaden, children }: Props) {
  const [stand, setzeStand] = useState<Zustand>({ baum: anfang, hinweise: offen });
  const [zuletzt, setzeZuletzt] = useState<string[]>(() => (schreiber ? liesAngesehen() : []));
  const [speicherstand, setzeSpeicherstand] = useState<Speicherstand>("gespeichert");
  const gesichert = useRef({ baum: anfang, hinweise: offen });
  /** Was nach unserer Kenntnis im Browser liegt; darauf bauen auch die Änderungen eines anderen Fensters auf. */
  const imBrowser = useRef(anfang);
  /** Zwei Fenster passen nicht von selbst zusammen: dieselbe Angabe, oder die andere Fassung ist nicht lesbar. */
  const [offeneFrage, setzeOffeneFrage] = useState<Streitfall[] | "unlesbar">();

  useEffect(() => {
    schreiber?.beobachte(setzeSpeicherstand, (baum, version) => {
      imBrowser.current = baum;
      abgleich?.lokalGesichert(baum, version);
    });
    return () => schreiber?.beobachte(() => {});
  }, [schreiber, abgleich]);

  useEffect(() => {
    if (!schreiber) return;
    if (gesichert.current.baum !== stand.baum) {
      const { dort } = stand;
      if (dort) {
        imBrowser.current = dort.baum;
        schreiber.setzeFort(dort.version);
        abgleich?.nimmLokal({ baum: dort.baum, version: dort.version }, dort.verbindung);
      }
      if (dort?.baum !== stand.baum) {
        schreiber.speichere(stand.baum);
        abgleich?.geaendert(stand.baum);
      }
    }
    // Die Prüfliste ist nur eine Arbeitshilfe; ein Fehler dabei soll nicht wie Datenverlust aussehen.
    if (gesichert.current.hinweise !== stand.hinweise && stand.dort?.hinweise !== stand.hinweise) pruefliste.speichere(stand.hinweise).catch(() => {});
    gesichert.current = { baum: stand.baum, hinweise: stand.hinweise };
  }, [schreiber, abgleich, stand]);

  // Beispiel und Familien-Link hinterlassen nichts auf dem Gerät.
  useEffect(() => {
    if (schreiber) schreibeAngesehen(zuletzt);
  }, [schreiber, zuletzt]);

  useEffect(() => void fotos.oeffne().catch(() => {}), [fotos]);

  // Eine Fassung aus der Ferne ist keine eigene Änderung und daher nicht rückgängig zu machen.
  const uebernimm = useCallback((baum: Stammbaum) => setzeStand(({ hinweise }) => ({ baum, hinweise })), []);

  const urheber = useCallback(
    // Bis zur Anmeldung bei Google ist nicht bekannt, wer gerade bearbeitet.
    (): Urheber => ({ von: abgleich?.jetzt.email ?? "lokal", zeit: new Date().toISOString() }),
    [abgleich],
  );

  const ersetze = useCallback<Stand["ersetze"]>((text, baum, hinweise) => {
    const wer = urheber();
    setzeStand((s) => ({
      // Hier haben alle Personen andere Kennungen: Der bisherige Verlauf passt nicht dazu, nur der mitgebrachte.
      baum: hinweise
        ? { ...baum, verlauf: [...baum.verlauf, { ...wer, text, personen: [] }] }
        : protokolliere(s.baum, { ...baum, verlauf: s.baum.verlauf }, wer, text),
      hinweise: hinweise ?? s.hinweise,
      vorher: { baum: s.baum, hinweise: s.hinweise },
      text,
    }));
  }, [urheber]);

  // Zurück in diesem Fenster: zeigen, was in einem anderen inzwischen gespeichert wurde.
  const { pathname } = useLocation();
  const holeAusAnderemFenster = useCallback(async () => {
    const geht = () => schreiber?.ruhig && darfTauschen() && abgleich?.jetzt.stand !== "verbindet";
    if (!geht()) return;
    const dort = await liesFensterstand().catch(() => undefined);
    if (!dort || dort.version === schreiber?.fassung) return;
    // Zuerst die Fotos, sonst fehlten sie kurz bei den neuen Personen.
    await fotos.schauNach().catch(() => {});
    if (!geht() || dort.version === schreiber?.fassung) return;
    const hier = imBrowser.current;
    setzeStand((s) => (s.baum === hier ? { baum: dort.baum, hinweise: dort.hinweise, dort } : s));
  }, [schreiber, abgleich, fotos]);
  useEffect(() => {
    const schau = () => {
      if (document.visibilityState === "visible") void holeAusAnderemFenster();
    };
    window.addEventListener("focus", schau);
    document.addEventListener("visibilitychange", schau);
    return () => {
      window.removeEventListener("focus", schau);
      document.removeEventListener("visibilitychange", schau);
    };
  }, [holeAusAnderemFenster]);
  // Solange „Bearbeiten“ offen war, blieb der alte Stand stehen.
  useEffect(() => void holeAusAnderemFenster(), [holeAusAnderemFenster, pathname]);

  /** Beide Fenster haben gespeichert: Beides bleibt, gefragt wird nur bei derselben Angabe. */
  const fuehreFensterZusammen = useCallback(
    async (hier: Stammbaum, wahl?: Wahl) => {
      const dort = await liesFensterstand().catch(() => undefined);
      if (!schreiber?.imKonflikt) return;
      if (!dort) return setzeOffeneFrage("unlesbar");
      await fotos.schauNach().catch(() => {});
      const { baum, streit } = fuehreZusammen(imBrowser.current, hier, dort.baum, urheber(), wahl, ZWEI_FENSTER);
      setzeOffeneFrage(streit.length ? streit : undefined);
      if (!streit.length) setzeStand((s) => (s.baum === hier ? { baum, hinweise: dort.hinweise, dort } : s));
    },
    [schreiber, fotos, urheber],
  );
  useEffect(() => {
    // Nach dem Zusammenführen hinkt `speicherstand` einen Durchgang nach.
    if (speicherstand !== "konflikt" || !schreiber?.imKonflikt) return;
    const uhr = setTimeout(() => void fuehreFensterZusammen(stand.baum));
    return () => clearTimeout(uhr);
  }, [speicherstand, schreiber, stand.baum, fuehreFensterZusammen]);

  const { bereit, drive } = useDrive(abgleich, stand.baum, fotos, uebernimm, ersetze, urheber);

  // Auch, wenn etwas noch nicht in Drive liegt: Der Browserspeicher allein ist keine Sicherung.
  const offeneDateien = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const warnen = speicherstand !== "gespeichert" || (!!drive?.email && (drive.offen || offeneDateien > 0));
  useEffect(() => {
    if (!warnen) return;
    const warne = (e: BeforeUnloadEvent) => {
      if (!verlassenErlaubt()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warne);
    return () => window.removeEventListener("beforeunload", warne);
  }, [warnen]);

  const aendere = useCallback<Stand["aendere"]>((text, wandle, geloescht) => {
    const wer = urheber();
    setzeStand(({ baum, hinweise }) => ({ baum: raeumeAuf(protokolliere(baum, wandle(baum, wer), wer, text), wer.zeit), hinweise, vorher: { baum }, text, geloescht }));
  }, [urheber]);

  const rueckgaengig = useCallback(() => {
    setzeStand((s) => (s.vorher ? { baum: s.vorher.baum, hinweise: s.vorher.hinweise ?? s.hinweise } : s));
  }, []);

  const schliesseAenderung = useCallback(() => setzeStand(({ baum, hinweise }) => ({ baum, hinweise })), []);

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
      geloescht: stand.vorher && stand.geloescht,
      aendere,
      ersetze,
      rueckgaengig,
      schliesseAenderung,
      urheber,
      hinweise: stand.hinweise,
      hakeAb,
      zuletzt: zuletzt.filter((id) => id in stand.baum.personen),
      merkeAngesehen,
      beispiel: !schreiber && !gast,
      gast,
      wechsle: onWechsel,
      speicherstand,
      speichereNochmal: () => {
        schreiber?.nochmal();
        abgleich?.nochmal();
      },
      fotos,
      drive,
    }),
    [stand, zuletzt, aendere, ersetze, rueckgaengig, schliesseAenderung, hakeAb, merkeAngesehen, schreiber, abgleich, gast, onWechsel, speicherstand, urheber, fotos, drive],
  );
  return (
    <StandKontext value={wert}>
      {bereit ? children : <p role="status" className="p-8 text-muted-foreground">Der Stammbaum wird aus Google Drive geladen …</p>}
      <KonfliktDialog
        offen={speicherstand === "konflikt" && offeneFrage === "unlesbar"}
        baum={stand.baum}
        onAndere={() => {
          abgleich?.beende();
          onNeuLaden?.();
        }}
        onEigene={() => void schreiber?.ersetzeAndereFassung()}
      />
      {speicherstand === "konflikt" && Array.isArray(offeneFrage) && (
        <StreitDialog
          key={offeneFrage.map((f) => `${f.schluessel}${f.hier}${f.dort}`).join()}
          fenster
          streit={offeneFrage}
          baum={stand.baum}
          onFertig={(wahl) => void fuehreFensterZusammen(stand.baum, wahl)}
        />
      )}
      <KonfliktDialog
        offen={drive?.stand === "konflikt" && !!drive.ganz && speicherstand !== "konflikt"}
        drive
        dort={drive?.dort}
        fehler={drive?.fehler}
        baum={stand.baum}
        onAndere={() => void abgleich?.nimmAndere()}
        onEigene={() => void abgleich?.behalteEigene()}
      />
      {drive?.stand === "konflikt" && drive.streit && speicherstand !== "konflikt" && (
        <StreitDialog
          key={drive.streit.map((f) => `${f.schluessel}${f.hier}${f.dort}`).join()}
          streit={drive.streit}
          baum={stand.baum}
          onFertig={(wahl) => void abgleich?.klaere(urheber(), wahl)}
        />
      )}
    </StandKontext>
  );
}
