import { CalendarDays, CalendarPlus, Printer } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link, Navigate } from "react-router";
import { Jahresansicht, Monatsansicht, Naechste } from "@/components/Kalenderansicht";
import { Kalenderdruck } from "@/components/Kalenderdruck";
import { Kasten } from "@/components/Kasten";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { speichereDatei } from "@/lib/ausgabe";
import { useSchmal } from "@/lib/schmal";
import { kurzName } from "@/model/abfragen";
import { MONATE } from "@/model/datum";
import { anlassImJahr, kalenderdatei, kalendername, kalendertage, naheVerwandte, ohneGeburtstag, type Kalenderart, type Kalendertag } from "@/model/geburtstage";
import { jahresblaetter } from "@/model/kalendersatz";
import { startpersonId } from "@/model/uebersicht";
import { ohneVerborgene } from "@/model/verborgen";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

const UMFANG = { nahe: "Nahe Verwandtschaft", alle: "Alle Lebenden" };
type Umfang = keyof typeof UMFANG;

const AUFTEILUNG = { monate: "Ein Blatt je Monat", jahr: "Ganzes Jahr auf einen Blick" };
type Aufteilung = keyof typeof AUFTEILUNG;

/** Ab November plant man schon das nächste Jahr. */
const vorgeschlagenesJahr = (jetzt = new Date()) => jetzt.getFullYear() + (jetzt.getMonth() >= 10 ? 1 : 0);

/** Geburtstage zum Nachschauen, dazu als Datei für den eigenen Kalender und als Jahreskalender zum Aufhängen. */
export function Geburtstagskalender() {
  const { baum: ganzer } = useStand();
  // Datei und Ausdruck gibt man leicht weiter, daher wie beim Familienbuch.
  const baum = useMemo(() => ohneVerborgene(ganzer), [ganzer]);
  const [umfang, setzeUmfang] = useGemerkt<Umfang>("umfang", "nahe");
  const [gewaehlt, setzeGewaehlt] = useGemerkt("person", startpersonId(baum) ?? "");
  const [hochzeiten, setzeHochzeiten] = useGemerkt("hochzeiten", false);
  const [todestage, setzeTodestage] = useGemerkt("todestage", false);
  const [erinnern, setzeErinnern] = useGemerkt("erinnern", false);
  const [jahr, setzeJahr] = useGemerkt("jahr", () => vorgeschlagenesJahr());
  const [ohne, setzeOhne] = useGemerkt<string[]>("ohne", []);
  const [exportOffen, setzeExportOffen] = useGemerkt("export", false);
  const [ansicht, setzeAnsicht] = useGemerkt<"monat" | "jahr">("ansicht", "monat");
  const [gezeigt, setzeGezeigt] = useGemerkt("monat", () => new Date().getFullYear() * 12 + new Date().getMonth());
  const [aufteilung, setzeAufteilung] = useGemerkt<Aufteilung>("aufteilung", "monate");
  const schmal = useSchmal();
  const [fehlendeOffen, setzeFehlendeOffen] = useState(false);
  const person = baum.personen[gewaehlt] ?? baum.personen[startpersonId(baum) ?? ""];

  const nur = useMemo(() => (umfang === "nahe" && person ? naheVerwandte(baum, person) : undefined), [baum, umfang, person]);
  const tage = useMemo(() => {
    const arten = new Set<Kalenderart>(["geburt", ...(hochzeiten ? ["heirat" as const] : []), ...(todestage ? ["tod" as const] : [])]);
    return kalendertage(baum, arten, nur);
  }, [baum, nur, hochzeiten, todestage]);
  const fehlende = useMemo(() => ohneGeburtstag(baum, nur), [baum, nur]);
  if (!person) return <Navigate to="/" replace />;

  const weg = new Set(ohne);
  const drin = tage.filter((tag) => !weg.has(tag.id));
  const schalte = (ids: string[], an: boolean) => setzeOhne(an ? ohne.filter((id) => !ids.includes(id)) : [...new Set([...ohne, ...ids])]);
  const blaetter = aufteilung === "jahr" ? jahresblaetter(drin, jahr).length : 1;
  const heuer = new Date().getFullYear();

  return (
    <div className="kalender mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5 print:m-0 print:max-w-none print:p-0">
      <div className="print:hidden">
        <h1 className="text-3xl font-semibold sm:text-4xl">Geburtstagskalender</h1>
        <div className="mt-2 mb-6 flex flex-wrap items-center justify-between gap-3 kompakt:mb-4">
          <p className="text-lg">
            {umfang === "nahe" ? `Nahe Verwandtschaft von ${kurzName(person)}` : UMFANG.alle}
            {drin.length < tage.length && <span className="text-muted-foreground"> · {tage.length - drin.length} abgewählt</span>}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {!exportOffen && (
              <div role="group" aria-label="Ansicht" className="flex rounded-lg border border-input bg-card p-0.5">
                {/* Am Handy steht statt des Monatsblatts die Liste der nächsten Tage. */}
                <Wahl an={ansicht === "monat"} onWahl={() => setzeAnsicht("monat")}>{schmal ? "Als Nächstes" : "Monat"}</Wahl>
                <Wahl an={ansicht === "jahr"} onWahl={() => setzeAnsicht("jahr")}>Jahr</Wahl>
              </div>
            )}
            <Button variant="outline" className="border-input bg-card" onClick={() => setzeExportOffen(!exportOffen)}>
              {exportOffen ? <><CalendarDays aria-hidden="true" />Zum Kalender</> : <><Printer aria-hidden="true" />Exportieren und drucken</>}
            </Button>
          </div>
        </div>

        {!exportOffen && (
          drin.length === 0 ? <p className="text-lg">Unter „Exportieren und drucken“ ist niemand mit vollständigem Geburtstag ausgewählt.</p>
          : ansicht === "jahr" ? (
            <Jahresansicht
              tage={drin}
              gezeigt={gezeigt}
              onGezeigt={setzeGezeigt}
              onMonat={schmal ? undefined : (monat) => {
                setzeGezeigt(monat);
                setzeAnsicht("monat");
                window.scrollTo(0, 0);
              }}
            />
          )
          : schmal ? <Naechste tage={drin} />
          : <Monatsansicht tage={drin} gezeigt={gezeigt} onGezeigt={setzeGezeigt} />
        )}

        {exportOffen && (
          <div className="max-w-4xl">
            <p>Was du hier auswählst, zeigt auch der Kalender auf dieser Seite.</p>

            <Kasten titel="Wer kommt hinein?">
              <div className="flex flex-wrap items-end gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="umfang" className="text-base">Auswahl</Label>
                  <NativeSelect id="umfang" value={umfang} onChange={(e) => setzeUmfang(e.target.value as Umfang)}>
                    {Object.entries(UMFANG).map(([wert, text]) => <NativeSelectOption key={wert} value={wert}>{text}</NativeSelectOption>)}
                  </NativeSelect>
                </div>
                {umfang === "nahe" && (
                  <div>
                    <p className="mb-2 font-semibold">von {kurzName(person)}</p>
                    <Personenwahl ohne={[person?.id ?? ""]} onWahl={(p) => setzeGewaehlt(p.id)} />
                  </div>
                )}
              </div>
              {umfang === "nahe" && <p className="mt-3 text-muted-foreground">Bis zu Cousins und Cousinen, mit Partnern, dazu Eltern, Geschwister und Kinder des eigenen Partners.</p>}
              <div className="mt-3 flex flex-wrap gap-x-8">
                <Haken an={hochzeiten} onAn={setzeHochzeiten}>Auch Hochzeitstage</Haken>
                <Haken an={todestage} onAn={setzeTodestage}>Auch Todestage</Haken>
              </div>
              {baum !== ganzer && <p className="mt-3 font-medium">Personen, die du für Gäste ausgeblendet hast, fehlen auch hier.</p>}
            </Kasten>

            <p role="status" className="mt-6 text-lg font-semibold">{drin.length === 1 ? "1 Eintrag" : `${drin.length} Einträge`} ausgewählt</p>
            <div className="grid items-stretch gap-x-6 md:grid-cols-2 *:mt-3">
              <Kasten titel="Für Handy und Computer">
                <p>Eine Datei für Google Kalender, Apple Kalender oder Outlook. Jeder Eintrag kommt jedes Jahr wieder.</p>
                <Haken an={erinnern} onAn={setzeErinnern}>Am Vortag um 9 Uhr erinnern</Haken>
                <Button
                  size="lg"
                  className="mt-2"
                  disabled={!drin.length}
                  onClick={() => speichereDatei(new Blob([kalenderdatei(drin, erinnern)], { type: "text/calendar;charset=utf-8" }), "geburtstage.ics")}
                >
                  <CalendarPlus aria-hidden="true" />Kalenderdatei herunterladen
                </Button>
              </Kasten>
              <Kasten titel="Zum Aufhängen">
                <p>A4 quer, mit dem Alter, das jemand wird.</p>
                <div className="my-2 flex flex-wrap items-center gap-3">
                  <Label htmlFor="aufteilung" className="sr-only">Aufteilung</Label>
                  <NativeSelect id="aufteilung" value={aufteilung} onChange={(e) => setzeAufteilung(e.target.value as Aufteilung)}>
                    {Object.entries(AUFTEILUNG).map(([wert, text]) => <NativeSelectOption key={wert} value={wert}>{text}</NativeSelectOption>)}
                  </NativeSelect>
                  <Label htmlFor="jahr" className="text-base">Jahr</Label>
                  <NativeSelect id="jahr" value={jahr} onChange={(e) => setzeJahr(Number(e.target.value))}>
                    {[heuer, heuer + 1].map((j) => <NativeSelectOption key={j} value={j}>{j}</NativeSelectOption>)}
                  </NativeSelect>
                </div>
                {aufteilung === "jahr" && blaetter > 1 && <p className="mb-2">Für ein Blatt sind es zu viele Einträge, es werden {blaetter}.</p>}
                <Button size="lg" disabled={!drin.length} onClick={() => window.print()}><Printer aria-hidden="true" />Drucken oder als PDF</Button>
                <p className="mt-2 text-muted-foreground">Für ein PDF im Druckfenster „Als PDF speichern“ wählen.</p>
              </Kasten>
            </div>

            <Kasten titel="So kommt die Datei in den Kalender">
              <ul className="list-disc space-y-2 pl-6">
                <li><strong>Google Kalender, auch fürs Android-Handy:</strong> einmal am Computer calendar.google.com öffnen, dann Zahnrad, „Einstellungen“, „Importieren &amp; Exportieren“. Danach erscheinen die Einträge auch am Handy.</li>
                <li><strong>iPhone, iPad und Mac:</strong> die Datei öffnen und alle Einträge hinzufügen. Klappt das am iPhone nicht, schick dir die Datei per E-Mail und öffne sie in der App „Mail“.</li>
                <li><strong>Outlook:</strong> im Kalender „Kalender hinzufügen“, dann „Aus Datei hochladen“.</li>
              </ul>
              <p className="mt-3">Leg dafür am besten einen eigenen Kalender „Geburtstage“ an. Er lässt sich mit einem Griff ausblenden oder löschen. Neue Geburtstage kommen erst mit einer neuen Datei dazu.</p>
              <p className="mt-3">Ob die Erinnerung mitkommt, hängt vom Programm ab. Bei Google stellst du sie sicherheitshalber in den Einstellungen des Kalenders selbst ein.</p>
            </Kasten>

            <Kasten titel="Einträge">
              <p>Was du abwählst, kommt weder in die Datei noch auf den Ausdruck.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" disabled={drin.length === tage.length} onClick={() => schalte(tage.map((t) => t.id), true)}>Alle auswählen</Button>
                <Button variant="outline" disabled={!drin.length} onClick={() => schalte(tage.map((t) => t.id), false)}>Alle abwählen</Button>
              </div>
              <div className="mt-4 gap-x-8 md:columns-2">
                {MONATE.map((monat, i) => {
                  const hier = tage.filter((t) => t.m === i + 1);
                  return hier.length > 0 && (
                    <section key={monat} aria-label={monat} className="mb-4">
                      <h3 className="border-b pb-1 text-xl font-semibold break-after-avoid">{monat}</h3>
                      <ul>
                        {hier.map((t) => (
                          <li key={t.id} className="break-inside-avoid">
                            <Haken an={!weg.has(t.id)} onAn={(an) => schalte([t.id], an)}>
                              {t.t}. {kalendername(t)} <span className="text-muted-foreground">· {dazu(t, jahr)}</span>
                            </Haken>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
              {tage.some((t) => t.m === 2 && t.t === 29) && <p className="text-muted-foreground">Der 29. Februar steht in Jahren ohne Schalttag am 1. März.</p>}
              {!tage.length && <p className="text-muted-foreground">Hier ist kein vollständiges Datum eingetragen.</p>}
              {fehlende.length > 0 && (
                <details className="mt-4 border-t pt-2" onToggle={(e) => setzeFehlendeOffen(e.currentTarget.open)}>
                  <summary className="min-h-11 cursor-pointer py-2.5 leading-snug outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
                    {fehlende.length === 1 ? "Bei 1 Person fehlt" : `Bei ${fehlende.length} Personen fehlt`} der genaue Geburtstag
                  </summary>
                  <p>Ohne Sterbedatum gelten sie im Zweifel als lebend.</p>
                  <ul className="gap-x-8 md:columns-2">
                    {fehlendeOffen && fehlende.map((p) => (
                      <li key={p.id}><Link to={`/person/${p.id}`} className="flex min-h-11 items-center underline underline-offset-4">{kurzName(p)}</Link></li>
                    ))}
                  </ul>
                </details>
              )}
            </Kasten>
          </div>
        )}
      </div>

      <div className="hidden print:block" data-farben="hell">
        <Kalenderdruck tage={drin} jahr={jahr} ganzesJahr={aufteilung === "jahr"} />
      </div>
    </div>
  );
}

function Wahl({ an, onWahl, children }: { an: boolean; onWahl: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={an}
      onClick={onWahl}
      className="min-h-11 rounded-md px-4 font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
    >
      {children}
    </button>
  );
}

/** Wer erst in diesem Jahr geboren ist, wird noch nichts. */
const dazu = (tag: Kalendertag, jahr: number) => (tag.j < jahr ? anlassImJahr(tag, jahr) : `* ${tag.j}`);

function Haken({ an, onAn, children }: { an: boolean; onAn: (an: boolean) => void; children: ReactNode }) {
  return (
    <Label className="min-h-11 items-start gap-3 py-2 text-base leading-snug font-normal">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={an} onChange={(e) => onAn(e.target.checked)} />
      <span>{children}</span>
    </Label>
  );
}
