import { ArrowLeft, ArrowRight, Check, ChevronRight, ExternalLink } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useParams } from "react-router";
import { Artmarke, Einstufung, Fundkarte } from "@/components/Fundkarte";
import { PersonenSuche } from "@/components/PersonenSuche";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { Bildnis } from "@/components/Bildnis";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { holeTexte } from "@/lib/eintragstexte";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { eintraegeVon, entscheide, gruppiere, istEntschieden, KeineFunde, liesFunde, mitTexten, nimmAuf, ordneZu, reineLinks, SICHERHEIT, uebernimmLinks, zaehltext, type Fund, type Fundgruppe, type Fundstand, type Linkfund, type Sicherheit } from "@/model/funde";
import { useStand, type DriveZugang } from "@/stand/kontext";

type Aendere = (wandle: (stand: Fundstand) => Fundstand) => Promise<void>;
type LegeBilder = DriveZugang["funde"]["legeEintraege"];

const bekannterName = ({ bekannt: b, zuordnung: { person } }: Fundgruppe) => (person ? kurzName(person) : [b.vorname, b.nachname].filter(Boolean).join(" "));
const anzahl = (g: Fundgruppe, lage: string) => g.funde.filter((f) => f.lage === lage).length;
const zuTun = (g: Fundgruppe) => anzahl(g, "offen") + anzahl(g, "spaeter") > 0;

/** So viele Personen stehen zuerst da; der Rest kommt auf Knopfdruck. */
const ZUERST = 10;

/** Funde aus der Recherche: Liste der betroffenen Personen oder, mit Kennung in der Adresse, die Karten zu einer. */
export function Funde() {
  const { drive, beispiel } = useStand();
  const { gruppe } = useParams();
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  // Einmal geladen, bleibt die Seite stehen, auch wenn die Verbindung kurz weg ist.
  const [war, setzeWar] = useState(verbunden);
  if (verbunden && !war) setzeWar(true);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      {drive && war ? <Inhalt gruppe={gruppe} /> : (
        <>
          <h1 className="text-3xl font-semibold sm:text-4xl">Funde aus der Recherche</h1>
          <p className="mt-3 text-lg">{beispiel ? "Im Beispiel gibt es keine Funde." : "Die Funde liegen in deinem Google Drive. Bitte verbinde dich zuerst."}</p>
          {drive && <Button className="mt-4" onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>Mit Google verbinden</Button>}
        </>
      )}
    </div>
  );
}

function Inhalt({ gruppe }: { gruppe?: string }) {
  const { baum, drive } = useStand();
  const [zugang] = useState(drive!.funde);
  const [stand, setzeStand] = useState<Fundstand>();
  const [meldung, setzeMeldung] = useState("");
  const [versuch, setzeVersuch] = useState(0);
  // Hier statt in der Liste, damit sie nach einer Person wieder so dasteht wie vorher.
  const [alle, setzeAlle] = useState(false);
  useEffect(() => {
    let vorbei = false;
    void (async () => {
      try {
        const da = await zugang.lade();
        if (vorbei) return;
        if (da) setzeStand(da);
        else setzeMeldung("Dieser Stammbaum liegt in einem anderen Google Drive. Funde sichten kann nur, wem er gehört.");
      } catch {
        if (!vorbei) setzeMeldung("Google Drive ist gerade nicht erreichbar.");
      }
    })();
    return () => void (vorbei = true);
  }, [zugang, versuch]);
  const aendere: Aendere = async (wandle) => setzeStand(await zugang.aendere(wandle));
  const gruppen = useMemo(() => (stand ? gruppiere(baum, stand) : []), [baum, stand]);

  if (!stand) {
    return (
      <>
        <h1 className="text-3xl font-semibold sm:text-4xl">Funde aus der Recherche</h1>
        <p role="status" className="mt-4 text-lg">{meldung || "Wird geladen …"}</p>
        {meldung && <Button className="mt-4" variant="outline" onClick={() => { setzeMeldung(""); setzeVersuch(versuch + 1); }}>Noch einmal versuchen</Button>}
      </>
    );
  }
  const eine = gruppe ? gruppen.find((g) => g.schluessel === gruppe) : undefined;
  return eine ? <Karten key={eine.schluessel} gruppe={eine} gruppen={gruppen} stand={stand} onAendere={aendere} /> : <Liste gruppen={gruppen} stand={stand} alle={alle} onAlle={() => setzeAlle(true)} onAendere={aendere} onBilder={zugang.legeEintraege} />;
}

function Liste({ gruppen, stand, alle, onAlle, onAendere, onBilder }: { gruppen: Fundgruppe[]; stand: Fundstand; alle: boolean; onAlle: () => void; onAendere: Aendere; onBilder: LegeBilder }) {
  const [offene, fertige] = [gruppen.filter(zuTun), gruppen.filter((g) => !zuTun(g))];
  const funde = gruppen.flatMap((g) => g.funde);
  const entschieden = funde.filter((f) => istEntschieden(f.lage)).length;
  const spaeter = funde.filter((f) => f.lage === "spaeter").length;
  const titel = `${zaehltext(funde.map((f) => f.fund))} zu ${gruppen.length === 1 ? "1 Person" : `${gruppen.length} Personen`}`;
  return (
    <>
      <h1 className="text-3xl font-semibold sm:text-4xl">Funde aus der Recherche</h1>
      <p className="mt-2 text-lg">In den Stammbaum kommt nur, was du übernimmst. Verworfenes wird nicht noch einmal vorgeschlagen.</p>
      <Linksammlung links={reineLinks(gruppen)} stand={stand} onAendere={onAendere} />
      {offene.length > 0 && (
        <Gruppenliste
          gruppen={alle ? offene : offene.slice(0, ZUERST)}
          titel={titel}
          unter={[`${entschieden} von ${funde.length} entschieden`, spaeter > 0 && `${spaeter} für später`].filter(Boolean).join(" · ")}
          {...(!alle && offene.length > ZUERST && { mehr: offene.length, onMehr: onAlle })}
        />
      )}
      {gruppen.length > 0 && !offene.length && <p className="mt-6 text-lg font-medium">Alles durchgesehen.</p>}
      <Einlesen onAendere={onAendere} onBilder={onBilder} weitere={gruppen.length > 0} />
      {fertige.length > 0 && <Gruppenliste gruppen={fertige} titel="Erledigt" />}
    </>
  );
}

/** Wo nur ein Link dazukommt und nichts widerspricht, genügt ein Knopf für alle. */
function Linksammlung({ links, stand, onAendere }: { links: Linkfund[]; stand: Fundstand; onAendere: Aendere }) {
  const { baum, drive, aendere, urheber } = useStand();
  const [arbeitet, setzeArbeitet] = useState("");
  const [mitText, setzeMitText] = useState(true);
  const texte = [...new Set(links.flatMap(({ fund }) => eintraegeVon(fund)))];
  const [meldung, setzeMeldung] = useState("");
  const [fehler, setzeFehler] = useState("");
  const seiten = links.reduce((n, { fund }) => n + fund.quellen.length, 0);
  const menge = `${seiten === 1 ? "1 Link" : `${seiten} Links`} zum Kirchenbuch`;
  const uebernimm = async () => {
    setzeArbeitet("Wird übernommen …");
    setzeFehler("");
    try {
      const da = mitText && texte.length ? await holeTexte(drive!.funde.eintrag, texte, (fertig) => setzeArbeitet(`Text ${fertig} von ${texte.length} wird geladen …`)) : {};
      const voll = links.map(({ fund, person }) => ({ fund: mitTexten(fund, da), person }));
      const fehlend = Object.values(da).filter((t) => !t).length;
      // Zuerst nur probieren, damit nichts als übernommen gilt, was sich nicht eintragen lässt.
      uebernimmLinks(baum, stand, voll, urheber());
      const zeit = new Date().toISOString();
      await onAendere((s) => links.reduce((neu, { fund, person }) => entscheide(neu, fund.id, { art: "uebernommen", zeit, personId: person.id }), s));
      aendere(`${menge} übernommen`, (b, wer) => uebernimmLinks(b, stand, voll, wer));
      setzeMeldung(`${menge} übernommen.${fehlend ? ` ${fehlend === 1 ? "1 Text liegt" : `${fehlend} Texte liegen`} nicht mehr in Google Drive und ${fehlend === 1 ? "fehlt" : "fehlen"}.` : ""}`);
    } catch {
      setzeFehler("Google Drive ist gerade nicht erreichbar. Es hat sich nichts geändert, bitte versuche es noch einmal.");
    }
    setzeArbeitet("");
  };
  // Zu einer Person können mehrere Funde gehören.
  const leute = new Set(links.map(({ person }) => person.id)).size;
  return (
    <>
      <p role="status" className={meldung && !links.length ? "mt-6 text-lg font-medium" : "sr-only"}>{links.length ? "" : meldung}</p>
      {links.length > 0 && (
        <section className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <h2 className="text-2xl font-semibold">{menge}</h2>
          <p className="mt-1 text-lg">{leute === 1 ? "Für 1 Person" : `Für ${leute} Personen`}, die schon im Stammbaum stehen. {texte.length ? "Außer dem Link und dem Text aus dem Kirchenbuch ändert sich nichts," : "Es kommt nur der Link dazu,"} und nichts davon widerspricht dem Stammbaum.</p>
          <details className="mt-1">
            <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring">Links ansehen</summary>
            <ul className="divide-y">
              {links.map(({ fund, person }) => (
                <li key={fund.id} className="py-2">
                  <Link to={`/person/${person.id}`} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{kurzName(person)}, {lebensjahre(person)}</Link>
                  {fund.quellen.map((q) => (
                    <a key={q.link} href={q.link} target="_blank" rel="noreferrer" aria-label={`${q.titel}, neues Fenster`} className="flex min-h-11 items-center gap-2 leading-snug text-primary underline underline-offset-4">
                      <span className="min-w-0 wrap-break-word">{q.titel}</span><ExternalLink aria-hidden="true" className="size-4 shrink-0" />
                    </a>
                  ))}
                </li>
              ))}
            </ul>
          </details>
          {texte.length > 0 && (
            <label className="mt-1 flex min-h-11 cursor-pointer items-start gap-3 py-2">
              <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={mitText} disabled={!!arbeitet} onChange={(e) => setzeMitText(e.target.checked)} />
              <span className="min-w-0 leading-snug">Text in heutigem Deutsch in die Lebensgeschichte mitnehmen</span>
            </label>
          )}
          <Button size="lg" className="mt-3" disabled={!!arbeitet} onClick={() => void uebernimm()}><Check aria-hidden="true" />Alle Links übernehmen</Button>
          {arbeitet && <p role="status" className="mt-2 font-medium">{arbeitet}</p>}
          <p role="alert" className={fehler ? "mt-3 font-medium text-destructive" : undefined}>{fehler}</p>
        </section>
      )}
    </>
  );
}

function Gruppenliste({ gruppen, titel, unter, mehr, onMehr }: { gruppen: Fundgruppe[]; titel: string; unter?: string; mehr?: number; onMehr?: () => void }) {
  const liste = useRef<HTMLUListElement>(null);
  const zeigeAlle = () => {
    flushSync(() => onMehr?.());
    // Der Knopf ist weg: Mit der Tastatur geht es bei der ersten neuen Zeile weiter.
    liste.current?.querySelectorAll("a")[ZUERST]?.focus({ preventScroll: true });
  };
  const stufen = Object.keys(SICHERHEIT) as Sicherheit[];
  return (
    <section className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 className="text-2xl font-semibold">{titel}</h2>
      {unter && <p className="mt-1 text-lg text-muted-foreground">{unter}</p>}
      <ul ref={liste} className="mt-2 divide-y">
        {gruppen.map((g) => {
          const { person } = g.zuordnung;
          const offen = g.funde.filter((f) => f.lage === "offen");
          const beste = stufen.find((s) => offen.some((f) => f.fund.sicherheit === s));
          const [alle, spaeter] = [g.funde.length, anzahl(g, "spaeter")];
          const rest = g.funde.filter((f) => !istEntschieden(f.lage)).length;
          const menge = rest === alle ? zaehltext(g.funde.map((f) => f.fund)) : rest ? `noch ${rest} von ${alle}` : `${alle} entschieden`;
          const text = [menge, spaeter > 0 && `${spaeter} für später`].filter(Boolean).join(", ");
          // „Sicher“ ist der Normalfall und stünde fast überall.
          const marken = [g.abweichung && <Artmarke key="art" art="abweichung" />, beste && beste !== "sicher" && <Einstufung key="stufe" wert={beste} kurz />].filter(Boolean);
          return (
            <li key={g.schluessel}>
              <Link to={`/funde/${g.schluessel}`} className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring">
                {person && <Bildnis person={person} />}
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block font-serif text-lg font-semibold wrap-break-word">{bekannterName(g)}</span>
                  <span className="block text-muted-foreground">
                    {person ? lebensjahre(person) : "Bitte zuerst zuordnen"}{` · ${text}`}
                  </span>
                  {marken.length > 0 && <span className="mt-1 flex flex-wrap gap-2 sm:hidden">{marken}</span>}
                </span>
                {marken.length > 0 && <span className="flex gap-3 max-sm:hidden">{marken}</span>}
                <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
              </Link>
            </li>
          );
        })}
      </ul>
      {mehr && <Button variant="outline" className="mt-3 w-full" onClick={zeigeAlle}>Alle {mehr} anzeigen</Button>}
    </section>
  );
}

function Einlesen({ onAendere, onBilder, weitere }: { onAendere: Aendere; onBilder: LegeBilder; weitere: boolean }) {
  const id = useId();
  const [ergebnis, setzeErgebnis] = useState<{ text: string; ausgelassen: { id: string; grund: string }[] }>();
  const [fehler, setzeFehler] = useState("");
  const [arbeitet, setzeArbeitet] = useState("");
  const waehle = async (e: ChangeEvent<HTMLInputElement>) => {
    const feld = e.target;
    const datei = feld.files?.[0];
    if (!datei) return;
    setzeFehler("");
    setzeErgebnis(undefined);
    setzeArbeitet("Wird eingelesen …");
    try {
      let roh: unknown;
      try {
        roh = JSON.parse(await datei.text());
      } catch {
        throw new KeineFunde("Das ist keine Datei mit Funden aus der Recherche.");
      }
      const gelesen = liesFunde(roh);
      // Zuerst die Bilder: Bricht es ab, verweist kein Fund auf etwas, das fehlt.
      await onBilder(gelesen.eintraege, (fertig, von) => setzeArbeitet(`Bild ${fertig + 1} von ${von} wird gespeichert …`));
      setzeArbeitet("Wird eingelesen …");
      let neu: Fund[] = [];
      let entfernt = 0;
      await onAendere((alt) => {
        const auf = nimmAuf(alt, gelesen);
        [neu, entfernt] = [auf.neu, auf.entfernt];
        return auf.stand;
      });
      const bilder = Object.keys(gelesen.eintraege).length;
      const teile = [zaehltext(neu) || "Nichts Neues", bilder > 0 && (bilder === 1 ? "1 Bild mit Abschrift" : `${bilder} Bilder mit Abschrift`), entfernt > 0 && `${entfernt} nicht mehr aktuell`].filter(Boolean);
      setzeErgebnis({ text: `Eingelesen: ${teile.join(", ")}.`, ausgelassen: gelesen.ausgelassen });
    } catch (e) {
      setzeFehler(e instanceof KeineFunde ? e.message : "Google Drive ist gerade nicht erreichbar. Bitte versuche es noch einmal.");
    }
    setzeArbeitet("");
    // Damit sich dieselbe Datei erneut wählen lässt.
    feld.value = "";
  };
  return (
    <section className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 className="mb-2 text-2xl font-semibold">{weitere ? "Weitere Funde einlesen" : "Funde einlesen"}</h2>
      <Label htmlFor={`${id}-datei`}>Datei mit den Funden</Label>
      {/* Ohne „accept“: Handys kennen die Endung nicht und würden die Datei ausgrauen. */}
      <Input
        id={`${id}-datei`}
        type="file"
        disabled={!!arbeitet}
        onChange={(e) => void waehle(e)}
        aria-describedby={fehler ? `${id}-fehler` : undefined}
        className="mt-1.5 h-14 bg-card py-2 file:mr-3 file:h-9 file:rounded-md file:bg-secondary file:px-3 file:text-base"
      />
      {fehler && <p id={`${id}-fehler`} role="alert" className="mt-2 font-medium text-destructive">{fehler}</p>}
      <p role="status" className={ergebnis || arbeitet ? "mt-2 font-medium" : undefined}>{arbeitet || ergebnis?.text}</p>
      {!!ergebnis?.ausgelassen.length && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring">Nicht angenommen: {ergebnis.ausgelassen.length}</summary>
          <ul className="list-disc pl-6">{ergebnis.ausgelassen.map((a, i) => <li key={i} className="wrap-break-word">{a.id}: {a.grund}</li>)}</ul>
        </details>
      )}
    </section>
  );
}

function Karten({ gruppe, gruppen, stand, onAendere }: { gruppe: Fundgruppe; gruppen: Fundgruppe[]; stand: Fundstand; onAendere: Aendere }) {
  const { person } = gruppe.zuordnung;
  const [anders, setzeAnders] = useState(false);
  const naechste = gruppen.find((g) => g !== gruppe && anzahl(g, "offen") > 0);
  // Was auf eine Entscheidung wartet, zuerst, davon wieder zuerst, was die Person selbst betrifft; sonst bleibt die Reihenfolge der Kette.
  const offene = gruppe.funde.filter((f) => f.lage === "offen");
  const sortiert = [...offene.filter((f) => f.fund.person), ...offene.filter((f) => !f.fund.person), ...gruppe.funde.filter((f) => f.lage !== "offen")];
  return (
    <>
      <Button asChild variant="ghost" className="-ml-2 px-2 text-primary"><Link to="/funde"><ArrowLeft aria-hidden="true" />Alle Funde</Link></Button>
      <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">Funde zu {bekannterName(gruppe)}</h1>
      {person && !anders ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-4">
          <p className="text-lg">Im Stammbaum: <Link to={`/person/${person.id}`} className="font-medium text-primary underline underline-offset-4">{[kurzName(person), lebensjahre(person)].join(", ")}</Link></p>
          <Button variant="ghost" className="-ml-2 px-2" onClick={() => setzeAnders(true)}>Jemand anderer ist gemeint</Button>
        </div>
      ) : (
        <Zuordnen gruppe={gruppe} onAendere={onAendere} onFertig={() => setzeAnders(false)} abbrechbar={anders && !!person} />
      )}
      {person && !anders && (
        <>
          <ul className="mt-5 grid gap-4">
            {sortiert.map(({ fund, lage }) => <Fundkarte key={fund.id} fund={fund} lage={lage} stand={stand} onAendere={onAendere} />)}
          </ul>
          {!offene.length && (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <p className="text-lg font-medium">Hier ist gerade nichts zu entscheiden.</p>
              {naechste && <Button asChild size="lg"><Link to={`/funde/${naechste.schluessel}`}>Weiter zu {bekannterName(naechste)}<ArrowRight aria-hidden="true" /></Link></Button>}
            </div>
          )}
        </>
      )}
    </>
  );
}

/** Steht die Person nicht eindeutig fest, entscheidet der Nutzer, bevor etwas an ihr hängt. */
function Zuordnen({ gruppe: { schluessel, bekannt: b, zuordnung }, onAendere, onFertig, abbrechbar }: { gruppe: Fundgruppe; onAendere: Aendere; onFertig: () => void; abbrechbar: boolean }) {
  const [fehler, setzeFehler] = useState(false);
  const waehle = async (personId: string) => {
    setzeFehler(false);
    try {
      await onAendere((s) => ordneZu(s, schluessel, personId));
      onFertig();
    } catch {
      setzeFehler(true);
    }
  };
  const angaben = [b.geburtsname && `geb. ${b.geburtsname}`, b.geburt && `geboren ${b.geburt}`, b.tod && `gestorben ${b.tod}`].filter(Boolean).join(", ");
  return (
    <section className="mt-5 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 className="text-2xl font-semibold">Wer ist das im Stammbaum?</h2>
      <p className="mt-1 text-lg">Gesucht wurde zu <strong>{[b.vorname, b.nachname].filter(Boolean).join(" ")}</strong>{angaben && `, ${angaben}`}.</p>
      {zuordnung.kandidaten.length > 0 && (
        <ul className="mt-3 grid gap-2">
          {zuordnung.kandidaten.map((p) => (
            <li key={p.id}>
              <Button variant="outline" className="h-auto min-h-14 w-full justify-start gap-3 py-2 text-left whitespace-normal" onClick={() => void waehle(p.id)}>
                <Bildnis person={p} /><PersonenAngaben person={p} />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 mb-2 font-semibold">{zuordnung.kandidaten.length ? "Oder jemand anderen suchen" : "Person suchen"}</p>
      <PersonenSuche onWahl={(p) => void waehle(p.id)} />
      {abbrechbar && <Button variant="outline" className="mt-3" onClick={onFertig}>Abbrechen</Button>}
      {fehler && <p role="alert" className="mt-3 font-medium text-destructive">Google Drive ist gerade nicht erreichbar. Bitte versuche es noch einmal.</p>}
    </section>
  );
}
