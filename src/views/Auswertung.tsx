import { ClipboardCopy, FileDown, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BriefkastenCode } from "@/components/BriefkastenCode";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { speichereDatei, tagesstempel } from "@/lib/ausgabe";
import { briefkasten } from "@/lib/briefkasten";
import { dieserStammbaum, erledigeVorschlag, hole, liesEinstellung, liesNamen, loescheAlles, loescheStammbaum, NutzungFehler, speichereNamen, type Protokolle } from "@/lib/nutzung";
import { alsAnalyse, alsText, beschreibeGeraet, geraetestand, schritte, stammbaeume, werteAus, type Zaehlung } from "@/model/nutzung";
import { useStand } from "@/stand/kontext";
import { version } from "../../package.json";

/** Der Code gilt hier nur, bis das Fenster zugeht; im eigenen Google Drive ist er schon gemerkt. */
const CODE = "nutzung-code";
const tag = (zeit: string) => new Date(zeit).toLocaleDateString("de-AT", { day: "numeric", month: "long" });

function wann(z: number) {
  const zeit = new Date(z);
  const gestern = new Date();
  gestern.setDate(gestern.getDate() - 1);
  const am = zeit.toDateString();
  const wort = am === new Date().toDateString() ? "heute" : am === gestern.toDateString() ? "gestern" : zeit.toLocaleDateString("de-AT", { day: "numeric", month: "long" });
  return `${wort}, ${zeit.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" })}`;
}

/** Auswahl für alles, was sich keinem Stammbaum zuordnen lässt. */
const FRUEHER = "frueher";

/** Wie die App benutzt wird, für den Verwalter. */
export function Auswertung() {
  const { drive } = useStand();
  const [code, setzeCode] = useState(() => sessionStorage.getItem(CODE) ?? undefined);
  const [sucht, setzeSucht] = useState(!code && !!drive);
  const [ladeListe] = useState(() => drive?.ergaenzungen.lade);
  useEffect(() => {
    if (sucht && ladeListe) void ladeListe().then((s) => setzeCode((c) => c ?? s?.code), () => {}).finally(() => setzeSucht(false));
  }, [sucht, ladeListe]);
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-14 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Auswertung</h1>
      <p className="mt-2 text-lg">Wie die App bedient wird und was besser werden soll. Namen und Inhalte aus dem Stammbaum sind nicht dabei.</p>
      {code ? (
        <Ergebnis code={code} onFalsch={() => { sessionStorage.removeItem(CODE); setzeCode(undefined); }} />
      ) : sucht ? (
        <p role="status" className="mt-6">Wird geladen …</p>
      ) : (
        <BriefkastenCode
          text="Die Auswertung sieht nur, wer den Code des Briefkastens hat."
          onCode={async (neu) => {
            await briefkasten.pruefeCode(neu);
            sessionStorage.setItem(CODE, neu);
            setzeCode(neu);
          }}
        />
      )}
    </div>
  );
}

function Ergebnis({ code, onFalsch }: { code: string; onFalsch: () => void }) {
  const [daten, setzeDaten] = useState<Protokolle>();
  const [meldung, setzeMeldung] = useState("");
  const [stammbaum, setzeStammbaum] = useState("");
  const [namen, setzeNamen] = useState(liesNamen);
  const [geraet, setzeGeraet] = useState("");
  const [kopiert, setzeKopiert] = useState(false);
  const [frage, setzeFrage] = useState(false);
  const [geleert, setzeGeleert] = useState("");
  const lade = useCallback(async () => {
    try {
      setzeDaten(await hole(code));
      setzeGeleert("");
      setzeMeldung("");
    } catch (e) {
      if (e instanceof NutzungFehler && e.status === 401) onFalsch();
      else setzeMeldung("Gerade nicht erreichbar. Die Auswertung gibt es nur mit Internet und unter alois-ahnenbuch.pages.dev.");
    }
    // `onFalsch` ist bei jedem Zeichnen neu, tut aber immer dasselbe.
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const uhr = setTimeout(() => void lade());
    return () => clearTimeout(uhr);
  }, [lade]);

  const gewaehlt = useCallback((e: { stammbaum?: string }) => !stammbaum || (e.stammbaum ?? FRUEHER) === stammbaum, [stammbaum]);
  const tage = useMemo(() => (daten?.tage ?? []).filter((t) => gewaehlt(t) && (!geraet || t.geraet === geraet)), [daten, gewaehlt, geraet]);
  const a = useMemo(() => werteAus(tage), [tage]);
  if (!daten) return <p role={meldung ? "alert" : "status"} className="mt-6">{meldung || "Wird geladen …"}</p>;

  const vorschlaege = daten.vorschlaege.filter(gewaehlt);
  const baeume = stammbaeume(daten.tage, daten.vorschlaege);
  const frueher = [...daten.tage, ...daten.vorschlaege].some((e) => !e.stammbaum);
  const nenne = (kennung?: string) => (kennung ? namen[kennung]?.trim() || `Stammbaum ${baeume.indexOf(kennung) + 1}` : "Früher");
  const hier = dieserStammbaum();
  // „Aktuell“ misst sich an allen Geräten, auch an denen der anderen Stammbäume.
  const geraete = geraetestand(daten.tage, version).filter((g) => daten.tage.some((t) => t.geraet === g.geraet && gewaehlt(t)));
  /** Wozu etwas gehört, solange alles durcheinander zu sehen ist. */
  const zusatz = (...kennungen: (string | undefined)[]) => (stammbaum || baeume.length + (frueher ? 1 : 0) < 2 ? "" : `${[...new Set(kennungen.map(nenne))].join(", ")} · `);
  const einzeln = !!stammbaum && stammbaum !== FRUEHER;
  const meines = liesEinstellung()?.geraet;
  return (
    <>
      {baeume.length > 0 && (
        <div className="mt-6 grid gap-1.5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="stammbaum" className="text-base">Stammbaum</Label>
              <NativeSelect
                id="stammbaum"
                value={stammbaum}
                onChange={(e) => {
                  setzeStammbaum(e.target.value);
                  setzeGeraet("");
                  setzeKopiert(false);
                }}
              >
                <NativeSelectOption value="">Alle</NativeSelectOption>
                {baeume.map((k) => <NativeSelectOption key={k} value={k}>{nenne(k)}{k === hier && " (gerade geöffnet)"}</NativeSelectOption>)}
                {frueher && <NativeSelectOption value={FRUEHER}>Früher</NativeSelectOption>}
              </NativeSelect>
            </div>
            {einzeln && (
              <div className="grid min-w-0 flex-[0_1_16rem] gap-1.5">
                <Label htmlFor="stammbaumname" className="text-base">Name</Label>
                <Input
                  id="stammbaumname"
                  value={namen[stammbaum] ?? ""}
                  placeholder="zum Beispiel Mama"
                  maxLength={40}
                  autoComplete="off"
                  onChange={(e) => {
                    const neu = { ...namen, [stammbaum]: e.target.value };
                    setzeNamen(neu);
                    speichereNamen(neu);
                  }}
                />
              </div>
            )}
          </div>
          {einzeln && <p className="text-muted-foreground">Der Name bleibt auf diesem Gerät und wird nicht übertragen.</p>}
          {stammbaum === FRUEHER && <p className="text-muted-foreground">Lässt sich keinem Stammbaum sicher zuordnen. Es verfällt nach 30 Tagen von selbst.</p>}
        </div>
      )}
      <div className="mt-6 flex flex-wrap items-end gap-3">
        {geraete.length > 1 && (
          <div className="grid gap-1.5">
            <Label htmlFor="geraet" className="text-base">Gerät</Label>
            <NativeSelect id="geraet" value={geraet} onChange={(e) => { setzeGeraet(e.target.value); setzeKopiert(false); }}>
              <NativeSelectOption value="">Alle Geräte</NativeSelectOption>
              {geraete.map(({ geraet: id, angaben: g }, i) => (
                <NativeSelectOption key={id} value={id}>{i + 1}. {g.art}, {g.breite} × {g.hoehe}{id === meines && " (dieses Gerät)"}</NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
        <Button variant="outline" onClick={() => void lade()}><RefreshCw aria-hidden="true" />Neu laden</Button>
        {tage.length + vorschlaege.length > 0 && (
          <Button onClick={() => speichereDatei(new Blob([JSON.stringify(alsAnalyse(tage, vorschlaege, nenne))], { type: "application/json" }), `bedienung-${tagesstempel()}.json`)}>
            <FileDown aria-hidden="true" />Für die Analyse herunterladen
          </Button>
        )}
        <Button
          variant="outline"
          onClick={() =>
            void navigator.clipboard.writeText(alsText(tage, vorschlaege, nenne)).then(
              () => setzeKopiert(true),
              () => setzeMeldung("Kopieren ist hier nicht erlaubt."),
            )
          }
        >
          <ClipboardCopy aria-hidden="true" />{kopiert ? "Kopiert" : "Alles als Text kopieren"}
        </Button>
        {stammbaum !== FRUEHER && (daten.tage.some(gewaehlt) || vorschlaege.length > 0) && (
          <Button variant="outline" onClick={() => setzeFrage(true)}><Trash2 aria-hidden="true" />{einzeln ? "Aufzeichnung löschen" : "Alles löschen"}</Button>
        )}
      </div>
      <p role="alert" className="mt-2 font-medium text-destructive empty:hidden">{meldung}</p>
      <p role="status" className="mt-2 font-medium empty:hidden">{geleert && `${geleert} Beim Neuladen kann es noch etwa eine Minute lang auftauchen.`}</p>
      <AlertDialog open={frage} onOpenChange={setzeFrage}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{einzeln ? `Aufzeichnung von „${nenne(stammbaum)}“ löschen?` : "Alles löschen?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {einzeln
                ? "Die Aufzeichnungen und Verbesserungsvorschläge dazu werden endgültig gelöscht, die der anderen bleiben."
                : "Die Aufzeichnungen und Verbesserungsvorschläge aller Geräte werden endgültig gelöscht."}{" "}
              Der Stammbaum selbst, Ergänzungen von Verwandten und Einträge zum Entziffern bleiben. Aufgezeichnet wird danach weiter.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                void (einzeln ? loescheStammbaum(stammbaum, code) : loescheAlles(code)).then(
                  () => {
                    setzeDaten({ tage: daten.tage.filter((t) => !gewaehlt(t)), vorschlaege: daten.vorschlaege.filter((v) => !gewaehlt(v)) });
                    setzeGeleert(einzeln ? `Aufzeichnung von „${nenne(stammbaum)}“ gelöscht.` : "Alles gelöscht.");
                    setzeStammbaum("");
                    setzeGeraet("");
                    setzeMeldung("");
                  },
                  () => setzeMeldung("Das hat nicht geklappt. Bitte versuche es noch einmal."),
                )
              }
            >
              Endgültig löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {geraete.length > 0 && (
        <Teil titel="Geräte">
          <ul className="grid gap-3">
            {geraete.map(({ geraet: id, angaben: g, zuletzt, aktuell }, i) => (
              <li key={id} className="border-t pt-3 first:border-0 first:pt-0">
                <p className="text-lg font-medium">{i + 1}. {g.art}{g.app && ", als App"}, {g.breite} × {g.hoehe}{id === meines && " (dieses Gerät)"}</p>
                <p>{zusatz(...daten.tage.filter((t) => t.geraet === id).map((t) => t.stammbaum))}Version {g.version} · <strong className={aktuell ? "text-primary" : "text-destructive"}>{aktuell ? "aktuell" : "veraltet"}</strong> · zuletzt offen {wann(zuletzt)}</p>
              </li>
            ))}
          </ul>
        </Teil>
      )}

      <Teil titel="Verbesserungsvorschläge">
        {vorschlaege.length ? (
          <ul className="grid gap-3">
            {vorschlaege.map((v) => (
              <li key={v.id} className="border-t pt-3 first:border-0 first:pt-0">
                <p className="text-lg wrap-anywhere whitespace-pre-wrap">{v.inhalt.text}</p>
                <p className="mt-1 text-muted-foreground">{zusatz(v.stammbaum)}{tag(v.inhalt.zeit)} · Seite „{v.inhalt.seite}“ · {v.inhalt.geraet.art}</p>
                <Button
                  variant="outline"
                  className="mt-2"
                  onClick={() =>
                    void erledigeVorschlag(v, code).then(
                      () => setzeDaten((d) => d && { ...d, vorschlaege: d.vorschlaege.filter((a) => a.id !== v.id) }),
                      () => setzeMeldung("Das hat nicht geklappt. Bitte versuche es noch einmal."),
                    )
                  }
                >
                  Erledigt, löschen
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Noch keine.</p>
        )}
      </Teil>

      {tage.length ? (
        <>
          <p className="mt-6 text-lg font-medium">{a.tage === 1 ? "1 Tag" : `${a.tage} Tage`} benutzt, zusammen etwa {a.minuten} {a.minuten === 1 ? "Minute" : "Minuten"}</p>
          <Teil titel="Was klappt und was abgebrochen wird">
            {a.ablaeufe.length ? (
              <table className="w-full text-left">
                <thead><tr className="border-b"><th className="py-1.5 pr-3">Ablauf</th><th className="pr-3">Fertig</th><th className="pr-3">Abgebrochen</th><th>Dauer</th></tr></thead>
                <tbody>
                  {a.ablaeufe.map((x) => (
                    <tr key={x.name} className="border-b last:border-0">
                      <td className="py-1.5 pr-3 font-medium">{x.name}</td><td className="pr-3">{x.fertig}</td><td className="pr-3">{x.abgebrochen}</td><td>{x.sekunden === undefined ? "–" : `${x.sekunden} s`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-muted-foreground">Noch nichts begonnen.</p>
            )}
          </Teil>
          {a.schritteAnfang.length > 0 && (
            <Teil titel="Geführter Anfang">
              <table className="w-full text-left">
                <thead><tr className="border-b"><th className="py-1.5 pr-3">Schritt</th><th className="pr-3">Geöffnet</th><th className="pr-3">Dauer</th><th>Aufgehört</th></tr></thead>
                <tbody>
                  {a.schritteAnfang.map((s) => (
                    <tr key={s.name} className="border-b last:border-0">
                      <td className="py-1.5 pr-3 font-medium">{s.name}</td><td className="pr-3">{s.anzahl}</td><td className="pr-3">{s.sekunden} s</td><td>{s.aufgehoert}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Teil>
          )}
          <div className="grid gap-x-6 md:grid-cols-2">
            <Liste titel="Gezögert" zeilen={a.gezoegert.map((g) => ({ ...g, name: `${g.name} · je ${g.sekunden} s` }))} />
            <Liste titel="Doppelt oder öfter geklickt" zeilen={a.mehrfach} />
            <Liste titel="Vergeblich getippt" zeilen={a.leer} />
            <Liste titel="Gleich wieder zurück" zeilen={a.gleichZurueck} />
            <Liste titel="Fehler und Suchen ohne Treffer" zeilen={a.fehler} />
            <Liste titel="Felder leer gelassen" zeilen={a.leereFelder} />
            <Liste titel="Suchend gerollt" zeilen={a.gesucht} />
            <Liste titel="Seiten" zeilen={a.seiten.map((s) => ({ ...s, name: `${s.name} · ${s.minuten} min` }))} />
            <Liste titel="Knöpfe" zeilen={a.knoepfe} />
            <Liste titel="Häufige Wege" zeilen={a.wege} />
          </div>
          <Teil titel="Schritt für Schritt">
            {tage.map((t) => (
              <details key={`${t.geraet}${t.datum}${t.stammbaum}`} className="border-t first:border-0">
                <summary className="min-h-11 cursor-pointer py-2.5 font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring">{zusatz(t.stammbaum)}{tag(t.datum)} · {beschreibeGeraet(t.inhalt.geraet)}</summary>
                <ol className="mb-4 grid gap-0.5">{schritte(t.inhalt).map((s, i) => <li key={i}>{s}</li>)}</ol>
              </details>
            ))}
          </Teil>
        </>
      ) : (
        <p className="mt-6 text-lg">Noch keine Aufzeichnung da. Sie kommt alle paar Minuten, solange die App offen und mit Google verbunden ist.</p>
      )}
    </>
  );
}

const Teil = ({ titel, children }: { titel: string; children: ReactNode }) => (
  <section className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
    <h2 className="mb-3 text-2xl font-semibold">{titel}</h2>
    {children}
  </section>
);

const KURZ = 8;
function Liste({ titel, zeilen }: { titel: string; zeilen: Zaehlung[] }) {
  const [alle, setzeAlle] = useState(false);
  return (
    <Teil titel={titel}>
      {!zeilen.length && <p className="text-muted-foreground">Nichts.</p>}
      <ul className="grid gap-1">
        {zeilen.slice(0, alle ? undefined : KURZ).map((z) => (
          <li key={z.name} className="flex gap-3"><span className="min-w-10 shrink-0 text-right font-semibold">{z.anzahl}×</span><span className="min-w-0 wrap-anywhere">{z.name}</span></li>
        ))}
      </ul>
      {zeilen.length > KURZ && !alle && <Button variant="outline" className="mt-3" onClick={() => setzeAlle(true)}>Alle {zeilen.length} zeigen</Button>}
    </Teil>
  );
}
