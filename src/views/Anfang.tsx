import { ArrowLeft, ArrowRight, Check, Pencil, Sprout } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useBlocker, useNavigate, useParams } from "react-router";
import { Kaestchen, Linien } from "@/components/Baumteile";
import { Bildnis } from "@/components/Bildnis";
import { DatumFeld } from "@/components/DatumFeld";
import { HeiratFragen } from "@/components/HeiratAngaben";
import { GeschlechtWahl } from "@/components/PersonHinzufuegen";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { TitelAendern } from "@/components/TitelAendern";
import { VerstorbenFelder } from "@/components/VerstorbenFelder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useAusschnitt } from "@/lib/ausschnitt";
import { merkeIch, useAnfangshilfe } from "@/lib/ersteschritte";
import { useAblauf } from "@/lib/nutzung";
import { useFlach, useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { kurzName, vollerName } from "@/model/abfragen";
import { begonnen, eingetragen, hatNamen, kinderOhnePartner, paarZu, partnerschaften, personAus, plaetze, SCHRITTE, trageAlleEin, type Entwuerfe, type Entwurf, type Platz, type Schritt } from "@/model/anfang";
import { berechneBaum } from "@/model/baumlayout";
import { speicherePerson } from "@/model/bearbeiten";
import { berechneGesamtbild } from "@/model/gesamtlayout";
import { elternseiten } from "@/model/seiten";
import { titelVon } from "@/model/titel";
import type { Heiratsantwort } from "@/model/heirat";
import type { Person, Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";

/** Darüber wären im ganzen Bild keine Namen mehr zu lesen. */
const ALLE_ZEIGEN = 40;

interface Angefangenes {
  entwuerfe: Entwuerfe;
  antworten: Record<string, Heiratsantwort>;
}

/** Angefangenes bleibt, wenn jemand eine Person berichtigt oder die Seite neu lädt. */
const speichername = (erstellt: string) => `anfang-${erstellt}`;
function liesAngefangenes(erstellt: string): Angefangenes {
  try {
    return { entwuerfe: {}, antworten: {}, ...(JSON.parse(sessionStorage.getItem(speichername(erstellt)) ?? "null") as Partial<Angefangenes> | null) };
  } catch {
    return { entwuerfe: {}, antworten: {} };
  }
}
function merkeAngefangenes(erstellt: string, neu: Partial<Angefangenes>) {
  try {
    sessionStorage.setItem(speichername(erstellt), JSON.stringify({ ...liesAngefangenes(erstellt), ...neu }));
  } catch {
    // Dann eben nur, solange die Seite offen ist.
  }
}

/** Bei wenig Höhe bleibt diese Zeile unten am Rand stehen, damit „Weiter“ immer zu sehen ist. */
const FUSS = "flach:sticky flach:bottom-0 flach:z-10 flach:-mx-4 flach:mt-3 flach:rounded-b-xl flach:border-t flach:bg-card flach:px-4 flach:py-2";

/** Geführter Anfang: links eintragen, rechts wächst der Stammbaum mit. Jede Eingabe ist gleich gespeichert, aufhören geht jederzeit. */
export function Anfang() {
  const { baum, aendere, urheber } = useStand();
  const { schritt: adresse } = useParams();
  const navigiere = useNavigate();
  const schmal = useSchmal();
  const flach = useFlach();
  const formular = useId();
  const fertig = useAblauf("Geführter Anfang");
  const hilfe = useAnfangshilfe(baum);
  const [entwuerfe, setzeEntwuerfe] = useState<Entwuerfe>(() => liesAngefangenes(baum.meta.erstellt).entwuerfe);
  const [antworten, setzeAntworten] = useState(() => liesAngefangenes(baum.meta.erstellt).antworten);
  const [gewaehlt, setzeGewaehlt] = useState<string>();
  const [fehler, setzeFehler] = useState("");
  const [runde, setzeRunde] = useState(0);

  const selbst = baum.personen[hilfe?.ichId ?? ""];
  const ich = selbst ?? baum.personen[startpersonId(baum) ?? ""];
  const stelle = Math.max(0, SCHRITTE.findIndex((s) => s.id === adresse));
  const schritt = SCHRITTE[stelle]!.id;
  if (!ich && stelle > 0) return <Navigate to="/anfang" replace />;

  const merke = (neu: Entwuerfe) => {
    merkeAngefangenes(baum.meta.erstellt, { entwuerfe: neu });
    setzeEntwuerfe(neu);
  };
  const merkeAntworten = (neu: Record<string, Heiratsantwort>) => {
    merkeAngefangenes(baum.meta.erstellt, { antworten: neu });
    setzeAntworten(neu);
  };
  const gehe = (ziel: number) => {
    setzeFehler("");
    setzeGewaehlt(undefined);
    window.scrollTo(0, 0);
    void navigiere(`/anfang/${SCHRITTE[ziel]!.id}`, { replace: true });
  };

  const offen = ich ? plaetze(baum, ich, schritt, entwuerfe) : [];
  // Ist der Partner eingetragen, geht es meist mit den Kindern weiter.
  const platz = offen.find((p) => p.schluessel === gewaehlt) ?? (schritt === "familie" && ich && partnerschaften(baum, ich).length ? offen[1] : offen[0]);

  const paar = platz && paarZu(baum, platz, entwuerfe);

  /** `false`, wenn noch ein Name fehlt. */
  const uebernimm = (liste: Platz[]): boolean => {
    if (!liste.length) return true;
    const ohne = liste.find((p) => !hatNamen(p, entwuerfe[p.schluessel] ?? {}));
    if (ohne) {
      setzeGewaehlt(ohne.schluessel);
      setzeFehler("Bitte zumindest einen Vornamen oder Nachnamen eingeben.");
      return false;
    }
    const neue = liste.map((p) => {
      const entwurf = entwuerfe[p.schluessel] ?? {};
      return { platz: p, entwurf, person: personAus(p, entwurf, urheber()) };
    });
    aendere(`${neue.map((n) => vollerName(n.person)).join(" und ")} hinzugefügt`, (stand, wer) =>
      trageAlleEin(stand, neue, antworten, wer),
    );
    // Was für den nächsten Partner gilt, ist eine neue Frage.
    const erledigt = liste.filter((p) => p.art === "partner").map((p) => `heirat ${p.schluessel}`);
    if (erledigt.length) merkeAntworten(Object.fromEntries(Object.entries(antworten).filter(([k]) => !erledigt.includes(k))));
    merke(Object.fromEntries(Object.entries(entwuerfe).filter(([k]) => !liste.some((p) => p.schluessel === k))));
    setzeFehler("");
    return true;
  };

  const trage = (e: FormEvent) => {
    e.preventDefault();
    if (!platz || !uebernimm([platz])) return;
    setzeGewaehlt(platz.art === "partner" ? undefined : platz.schluessel);
    setzeRunde(runde + 1);
  };

  /** Was schon dasteht, soll nicht verloren gehen, egal wohin es weitergeht. */
  const begonnene = offen.filter((p) => begonnen(entwuerfe[p.schluessel]));
  const uebernimmBegonnenes = () => uebernimm(begonnene);
  const wechsle = (ziel: number) => {
    if (uebernimmBegonnenes()) gehe(ziel);
  };
  const weiter = () => {
    if (!uebernimmBegonnenes()) return;
    if (stelle < SCHRITTE.length - 1) return gehe(stelle + 1);
    fertig();
    void navigiere("/");
  };

  const name = (s: (typeof SCHRITTE)[number]) => (s.id === "du" && ich && !selbst ? kurzName(ich) : s.name);

  return (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,29rem)_minmax(0,1fr)] lg:py-5 kompakt:gap-4 kompakt:py-4 flach:gap-3 flach:py-3">
      <div className="lg:col-span-2 flach:flex flach:flex-wrap flach:items-baseline flach:gap-x-4">
        <h1 className="text-3xl font-semibold lg:text-4xl flach:text-2xl">{ich ? (selbst ? "Dein Stammbaum wächst" : "Der Stammbaum wächst") : "Hier beginnt dein Stammbaum"}</h1>
        <p className="mt-1 text-lg text-muted-foreground flach:mt-0 flach:text-base">Was du einträgst, ist gleich gespeichert. Du kannst jederzeit aufhören und später weitermachen.</p>
        {ich && (
          <nav aria-label="Schritte" data-dicht={flach ? "" : undefined} className="mt-4 flach:mt-2 flach:w-full">
            <ol className="flex flex-wrap gap-2">
              {SCHRITTE.map((s, i) => {
                const hier = i === stelle;
                const da = eingetragen(baum, ich, s.id).length > 0;
                return (
                  <li key={s.id}>
                    <Button
                      variant="outline"
                      aria-current={hier ? "step" : undefined}
                      onClick={() => wechsle(i)}
                      className={cn("gap-2 border-input bg-card px-2 sm:px-3", hier && "border-primary bg-accent font-semibold")}
                    >
                      <span aria-hidden="true" className={cn("flex size-7 flach:size-6 shrink-0 items-center justify-center rounded-full border border-primary", da && "bg-primary text-primary-foreground")}>
                        {da ? <Check /> : i + 1}
                      </span>
                      <span className={cn(!hier && "max-sm:sr-only")}>{name(s)}</span>
                      {da && <span className="sr-only">, schon eingetragen</span>}
                    </Button>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
      </div>

      <section aria-labelledby="frage" data-dicht={flach ? "" : undefined} className="self-start rounded-xl border bg-card p-5 shadow-sm kompakt:p-4 flach:px-4 flach:pt-3 flach:pb-0">
        {!ich ? (
          <Selbst onFertig={() => gehe(1)} />
        ) : (
          <>
            <BeimVerlassen offen={begonnene.length > 0} onWeg={() => uebernimm(begonnene.filter((p) => hatNamen(p, entwuerfe[p.schluessel] ?? {})))} />
            <h2 id="frage" className="text-2xl font-semibold flach:text-xl">{frageNach(schritt, selbst ? undefined : ich)}</h2>
            {schritt !== "du" && <p className="mt-1 leading-snug text-muted-foreground flach:mt-0">{HINWEIS[schritt]}</p>}
            <Liste personen={eingetragen(baum, ich, schritt)} />

            {schritt === "du" && (
              <div className="mt-5 border-t pt-4">
                <h3 className="mb-2 font-sans font-semibold">Name des Stammbaums</h3>
                <TitelAendern />
              </div>
            )}
            {schritt === "eltern" && !offen.length && <p className="mt-3">Mutter und Vater stehen schon da.</p>}
            {schritt === "grosseltern" && !offen.length && (
              eingetragen(baum, ich, "eltern").length ? <p className="mt-3">Alle Großeltern stehen schon da.</p> : (
                <div className="mt-3">
                  <p className="mb-2">Dafür braucht es zuerst die Eltern.</p>
                  <Button variant="outline" onClick={() => gehe(2)}>Zu den Eltern</Button>
                </div>
              )
            )}

            {platz && (
              <form id={formular} onSubmit={trage} noValidate className="mt-4 grid gap-4 border-t pt-4 flach:mt-2 flach:gap-2 flach:pt-3">
                {offen.length > 1 && (
                  <div role="group" aria-label="Wen trägst du ein?" className="grid grid-cols-2 gap-2">
                    {offen.map((p) => (
                      <Button
                        key={p.schluessel}
                        type="button"
                        variant="outline"
                        aria-pressed={p === platz}
                        onClick={() => {
                          setzeGewaehlt(p.schluessel);
                          setzeFehler("");
                        }}
                        className="h-auto min-h-11 dicht:h-auto dicht:min-h-9 dicht:py-1 flex-col gap-0 border-input bg-card px-2 py-1.5 leading-tight whitespace-normal aria-pressed:border-2 aria-pressed:border-primary aria-pressed:bg-accent"
                      >
                        <span className="font-semibold">{p.wer}</span>
                        {p.dazu && <span className="font-normal">{p.dazu}</span>}
                      </Button>
                    ))}
                  </div>
                )}
                {offen.length === 1 && <h3 className="font-sans font-semibold">{[platz.wer, platz.dazu].filter(Boolean).join(" · ")}</h3>}
                <Felder
                  key={`${platz.schluessel} ${runde}`}
                  platz={platz}
                  entwurf={entwuerfe[platz.schluessel] ?? {}}
                  onEntwurf={(neu) => merke({ ...entwuerfe, [platz.schluessel]: neu })}
                  fehler={fehler}
                  // Am Handy ginge sonst gleich die Tastatur auf und verdeckte die Frage.
                  sofort={!schmal}
                />
                <Verbindung baum={baum} ich={ich} platz={platz} entwurf={entwuerfe[platz.schluessel] ?? {}} onEntwurf={(neu) => merke({ ...entwuerfe, [platz.schluessel]: neu })} />
                {paar && <HeiratFragen key={`${paar.schluessel} ${runde}`} paar={paar.paar} wert={antworten[paar.schluessel] ?? {}} onWert={(neu) => merkeAntworten({ ...antworten, [paar.schluessel]: neu })} />}
                {!flach && <Button type="submit" size="lg">Hinzufügen</Button>}
              </form>
            )}

            <div className={cn("mt-5 flex flex-wrap justify-between gap-3 border-t pt-4", FUSS)}>
              {stelle > 0 ? <Button variant="ghost" onClick={() => wechsle(stelle - 1)}><ArrowLeft aria-hidden="true" />Zurück</Button> : <span />}
              {platz && flach && <Button type="submit" form={formular} className="flex-1">Hinzufügen</Button>}
              <Button variant={platz ? "outline" : "default"} className={platz && "border-primary bg-card text-primary"} onClick={weiter}>
                {stelle < SCHRITTE.length - 1 ? <>Weiter<ArrowRight aria-hidden="true" /></> : <><Check aria-hidden="true" />Fertig</>}
              </Button>
            </div>
          </>
        )}
      </section>

      <div className="h-80 overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche lg:sticky lg:top-[calc(var(--wegleiste)+1.25rem)] lg:h-[max(24rem,calc(100dvh-var(--wegleiste)-13rem))] flach:top-[calc(var(--wegleiste)+0.75rem)] flach:h-[calc(100dvh-var(--wegleiste)-7.5rem)]">
        {ich ? <Vorschau baum={baum} ichId={ich.id} /> : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <Sprout aria-hidden="true" className="size-14 text-primary" strokeWidth={1.5} />
            <p className="max-w-80 font-serif text-xl">Hier wächst dein Stammbaum mit, sobald du dich eingetragen hast.</p>
          </div>
        )}
      </div>
    </div>
  );
}

const HINWEIS: Record<Exclude<Schritt, "du">, string> = {
  familie: "Gibt es niemanden, geh einfach weiter.",
  eltern: "Ein Name genügt. Was du nicht weißt, bleibt leer.",
  geschwister: "Gibt es keine, geh einfach weiter. Halbgeschwister trägst du später auf der Seite von Mutter oder Vater ein.",
  grosseltern: "Auch ein Vorname allein hilft schon. Den Rest ergänzt du, wenn du mehr weißt.",
};

/** Mit `person` ist jemand anderer gemeint als der, der gerade tippt. */
function frageNach(schritt: Schritt, person?: Person): string {
  if (person) return { du: kurzName(person), familie: "Partner und Kinder", eltern: "Eltern", geschwister: "Geschwister", grosseltern: "Großeltern" }[schritt] + (schritt === "du" ? "" : ` von ${kurzName(person)}`);
  return { du: "Das bist du", familie: "Hast du Partner und Kinder?", eltern: "Wer sind deine Eltern?", geschwister: "Hast du Geschwister?", grosseltern: "Wer sind deine Großeltern?" }[schritt];
}

/** Wer über das Menü weggeht, verliert nichts: Was schon dasteht, wird wie bei „Weiter“ noch eingetragen. */
function BeimVerlassen({ offen, onWeg }: { offen: boolean; onWeg: () => void }) {
  // Zum Berichtigen einer Person kommt man gleich wieder, dafür bleibt Angefangenes stehen.
  const sperre = useBlocker(({ nextLocation }) => offen && !/^\/anfang|\/bearbeiten$/.test(nextLocation.pathname));
  const eingetragen = useRef(false);
  useEffect(() => {
    if (sperre.state !== "blocked") return;
    if (offen && !eingetragen.current) {
      eingetragen.current = true;
      onWeg();
    }
    sperre.proceed();
  }, [sperre, offen, onWeg]);
  useEffect(() => {
    if (!offen) return;
    const warne = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warne);
    return () => window.removeEventListener("beforeunload", warne);
  }, [offen]);
  return null;
}

/** Der erste Schritt: Name des Stammbaums und man selbst. */
function Selbst({ onFertig }: { onFertig: () => void }) {
  const { baum, aendere, urheber } = useStand();
  const id = useId();
  const schmal = useSchmal();
  const [titel, setzeTitel] = useState(titelVon(baum));
  const [entwurf, setzeEntwurf] = useState<Entwurf>({});
  const [fehler, setzeFehler] = useState("");
  const ohneNachname = { nachname: "" };
  const trageEin = () => {
    const person = personAus(ohneNachname, entwurf, urheber());
    aendere(`${vollerName(person)} hinzugefügt`, (stand, wer) => {
      const neu = speicherePerson(stand, person, wer);
      return { ...neu, meta: { ...neu.meta, titel: titel.trim() || titelVon(stand), stammpersonId: person.id } };
    });
    merkeIch(person.id);
    return true;
  };
  const { frage, erlaube } = useVerlassensfrage(begonnen(entwurf), "Du bist noch nicht eingetragen.", hatNamen(ohneNachname, entwurf) ? { wort: "Hinzufügen", tu: trageEin } : undefined);
  const sende = (e: FormEvent) => {
    e.preventDefault();
    if (!hatNamen(ohneNachname, entwurf)) return setzeFehler("Bitte zumindest einen Vornamen oder Nachnamen eingeben.");
    trageEin();
    erlaube();
    onFertig();
  };
  return (
    <form onSubmit={sende} noValidate className="grid gap-4 flach:gap-2.5">
      {frage}
      <div>
        <h2 id="frage" className="text-2xl font-semibold flach:text-xl">Wer bist du?</h2>
        <p className="mt-1 leading-snug text-muted-foreground flach:mt-0">Ein Name genügt, alles andere kann leer bleiben.</p>
      </div>
      <Felder platz={ohneNachname} entwurf={entwurf} onEntwurf={setzeEntwurf} fehler={fehler} sofort={!schmal} />
      <p className="-mt-1 leading-snug text-muted-foreground">Einen späteren Namen, etwa nach der Hochzeit, trägst du auf deiner Personenseite unter „Bearbeiten“ ein.</p>
      <div className="grid gap-1.5 border-t pt-4 flach:gap-1 flach:pt-2">
        <Label htmlFor={`${id}-titel`}>Wie soll der Stammbaum heißen?</Label>
        <Input id={`${id}-titel`} value={titel} maxLength={60} onChange={(e) => setzeTitel(e.target.value)} autoComplete="off" />
      </div>
      <div className={cn("grid", FUSS, "flach:mt-0")}><Button type="submit" size="lg">Weiter<ArrowRight aria-hidden="true" /></Button></div>
    </form>
  );
}

interface FelderProps {
  platz: Pick<Platz, "nachname" | "geschlecht" | "mitTod">;
  entwurf: Entwurf;
  onEntwurf: (neu: Entwurf) => void;
  fehler: string;
  /** Gleich ins erste Feld. */
  sofort: boolean;
}

function Felder({ platz, entwurf, onEntwurf, fehler, sofort }: FelderProps) {
  const id = useId();
  const setze = (teil: Entwurf) => onEntwurf({ ...entwurf, ...teil });
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 flach:gap-3">
        <div className="grid content-start gap-1.5">
          <Label htmlFor={`${id}-vorname`}>Vorname</Label>
          <Input
            id={`${id}-vorname`}
            value={entwurf.vorname ?? ""}
            onChange={(e) => setze({ vorname: e.target.value })}
            aria-invalid={!!fehler}
            aria-describedby={fehler ? `${id}-fehler` : undefined}
            autoComplete="off"
            autoFocus={sofort}
          />
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor={`${id}-nachname`}>Nachname bei Geburt</Label>
          <Input id={`${id}-nachname`} value={entwurf.nachname ?? platz.nachname} onChange={(e) => setze({ nachname: e.target.value })} autoComplete="off" />
        </div>
      </div>
      {fehler && <p id={`${id}-fehler`} role="alert" className="text-destructive">{fehler}</p>}
      <div className="grid gap-4 sm:grid-cols-2 flach:gap-3">
        {!platz.geschlecht && (
          <div className="grid content-start gap-1.5">
            <Label htmlFor={`${id}-geschlecht`}>Geschlecht</Label>
            <GeschlechtWahl id={`${id}-geschlecht`} wert={entwurf.geschlecht ?? "u"} onWert={(geschlecht) => setze({ geschlecht })} />
          </div>
        )}
        <DatumFeld beschriftung="Geburtsdatum" wert={entwurf.geburt ?? ""} onWert={(geburt) => setze({ geburt })} />
        {platz.mitTod && <VerstorbenFelder verstorben={!!entwurf.verstorben} tod={entwurf.tod ?? ""} onWert={setze} className={platz.geschlecht && "sm:pt-7"} />}
      </div>
    </>
  );
}

/** Kind: von welchem Partner. Partner: ob er auch Elternteil der Kinder ist, die schon dastehen. */
function Verbindung({ baum, ich, platz, entwurf, onEntwurf }: { baum: Stammbaum; ich: Person; platz: Platz; entwurf: Entwurf; onEntwurf: (neu: Entwurf) => void }) {
  const id = useId();
  if (platz.art === "kind") {
    const paare = partnerschaften(baum, ich);
    if (!paare.length) return null;
    return (
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-mit`}>Anderer Elternteil</Label>
        <NativeSelect id={`${id}-mit`} value={entwurf.familieId ?? paare.at(-1)!.familie.id} onChange={(e) => onEntwurf({ ...entwurf, familieId: e.target.value })}>
          {paare.map(({ familie, partner }) => <NativeSelectOption key={familie.id} value={familie.id}>{kurzName(partner)}</NativeSelectOption>)}
          <NativeSelectOption value="">Unbekannt oder jemand anderer</NativeSelectOption>
        </NativeSelect>
      </div>
    );
  }
  const offen = platz.art === "partner" && kinderOhnePartner(baum, ich);
  if (!offen) return null;
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        checked={!entwurf.nichtElternteil}
        onChange={(e) => onEntwurf({ ...entwurf, nichtElternteil: e.target.checked ? undefined : true })}
        className="size-5 shrink-0 accent-primary"
      />
      Auch Elternteil von {offen.kinder.map((k) => k.vorname || kurzName(k)).join(" und ")}
    </label>
  );
}

function Liste({ personen }: { personen: { person: Person; wort: string }[] }) {
  if (!personen.length) return null;
  return (
    <ul className="mt-3 grid gap-1 flach:mt-2 flach:gap-0">
      {personen.map(({ person, wort }) => (
        <li key={person.id} className="flex items-center gap-3">
          <Bildnis person={person} />
          <span className="min-w-0 flex-1"><PersonenAngaben person={person} zusatz={wort} /></span>
          <Button asChild variant="ghost" size="icon">
            <Link to={`/person/${person.id}/bearbeiten`} aria-label={`${kurzName(person)} bearbeiten`}><Pencil aria-hidden="true" /></Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** Nur zum Anschauen: Alles, was hier steht, steht auch links in den Schritten. */
function Vorschau({ baum, ichId }: { baum: Stammbaum; ichId: string }) {
  const klein = Object.keys(baum.personen).length <= ALLE_ZEIGEN;
  const bild = useMemo(
    () => (klein ? berechneGesamtbild(baum, ichId) : berechneBaum(baum, ichId, { mitPartnern: true, nurLesen: true, gast: false })),
    [baum, ichId, klein],
  );
  const seiten = useMemo(() => elternseiten(baum, ichId), [baum, ichId]);
  const { flaeche, ebene } = useAusschnitt(bild, { startgroesse: 0.35, rand: 24, unten: 24 });
  return (
    <div ref={flaeche} inert aria-hidden="true" className="pointer-events-none relative h-full overflow-hidden">
      <div ref={ebene} className="absolute top-0 left-0 origin-top-left">
        <Linien bild={bild} />
        {bild.kaesten.map((k) => (
          <Kaestchen key={k.schluessel} klein={klein} ohneWohnort kasten={k} person={baum.personen[k.personId]!} seite={seiten.get(k.personId)} gewaehlt={k.personId === ichId} onKlick={nichts} onFokus={nichts} />
        ))}
      </div>
    </div>
  );
}
const nichts = () => {};
