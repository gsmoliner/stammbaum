import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { DatumFeld } from "@/components/DatumFeld";
import { Fotowahl, type Bilder } from "@/components/Fotowahl";
import { HeiratsnameFeld } from "@/components/HeiratsnameFeld";
import { NochJemandFelder } from "@/components/NochJemandFelder";
import { ScheidungFelder, ScheidungOhneStammbaum } from "@/components/ScheidungFelder";
import { Textfeld } from "@/components/Textfeld";
import { Zeilen } from "@/components/Zeilen";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { briefkasten, BriefkastenFehler } from "@/lib/briefkasten";
import { packeAntwort } from "@/lib/ergaenzungspaket";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { istGeheimnis, kennungAus, oeffneBitte, versiegle } from "@/lib/umschlag";
import { ausgefuellt, FELDER, leereAntwort, type Feld, type Formular, type Formularperson, type Personenantwort } from "@/model/ergaenzung";
import { nochJemandDa } from "@/model/nochjemand";

/** Seite für Verwandte: fehlende Angaben eintragen und zurückschicken. Ohne Anmeldung und ohne Einblick in den Stammbaum. */
export function Ergaenzen({ geheim }: { geheim: string }) {
  const [formular, setzeFormular] = useState<Formular>();
  const [fehler, setzeFehler] = useState("");
  const [versuch, setzeVersuch] = useState(0);

  useEffect(() => {
    let vorbei = false;
    void (async () => {
      try {
        if (!istGeheimnis(geheim)) throw new BriefkastenFehler("ungueltig");
        const daten = await oeffneBitte(await briefkasten.liesBitte(await kennungAus(geheim)), geheim);
        const gelesen = JSON.parse(new TextDecoder().decode(daten)) as Formular;
        if (!vorbei) setzeFormular(gelesen);
      } catch (e) {
        const ungueltig = e instanceof BriefkastenFehler && e.grund === "ungueltig";
        if (!vorbei) setzeFehler(ungueltig ? "ungueltig" : "netz");
      }
    })();
    return () => void (vorbei = true);
  }, [geheim, versuch]);

  if (formular) return <Bogen geheim={geheim} formular={formular} />;
  if (!fehler) return <Seite titel="Einen Moment …"><p role="status">Das Formular wird geladen.</p></Seite>;
  return fehler === "ungueltig" ? (
    <Seite titel="Dieser Link gilt nicht mehr">
      <p className="text-lg">Entweder ist deine Antwort schon angekommen, dann vielen Dank! Oder der Link ist abgelaufen. In diesem Fall bitte in der Familie um einen neuen.</p>
    </Seite>
  ) : (
    <Seite titel="Das hat nicht geklappt">
      <p className="text-lg">Das Formular ist gerade nicht erreichbar. Bitte prüfe die Internetverbindung.</p>
      <Button className="mt-4" onClick={() => { setzeFehler(""); setzeVersuch((v) => v + 1); }}>Noch einmal versuchen</Button>
    </Seite>
  );
}

interface Entwurf {
  personen: Personenantwort[];
  hinweis: string;
}

/** Bis das Fenster geschlossen wird; Fotos sind dafür zu groß. */
function liesEntwurf(name: string, anzahl: number): Entwurf {
  try {
    const e = JSON.parse(sessionStorage.getItem(name) ?? "null") as Entwurf | null;
    if (e?.personen.length === anzahl) return { ...e, personen: e.personen.map((p) => ({ ...leereAntwort(), ...p, fotos: [] })) };
  } catch {
    // Unlesbar: neu beginnen.
  }
  return { personen: Array.from({ length: anzahl }, leereAntwort), hinweis: "" };
}

/** Nur dass geantwortet wurde, nicht was: Danach beginnt das Formular leer, und eine neue Antwort ersetzt die alte. */
const GESCHICKT = "ergaenzen-geschickt-";
const schonGeschickt = (geheim: string) => {
  try {
    return localStorage.getItem(GESCHICKT + geheim) !== null;
  } catch {
    return false;
  }
};

function Bogen({ geheim, formular }: { geheim: string; formular: Formular }) {
  const name = `ergaenzen-${geheim}`;
  const [entwurf, setzeEntwurf] = useState(() => liesEntwurf(name, formular.personen.length));
  const [bilder, setzeBilder] = useState<Bilder>({});
  const [lage, setzeLage] = useState<"offen" | "sendet" | "fertig">("offen");
  const [meldung, setzeMeldung] = useState("");
  const kopf = useRef<HTMLHeadingElement>(null);
  const [frueher] = useState(() => schonGeschickt(geheim));
  /** Seit dem Öffnen oder dem letzten Abschicken etwas geändert. */
  const [geaendert, setzeGeaendert] = useState(false);

  useEffect(() => sessionStorage.setItem(name, JSON.stringify(entwurf)), [name, entwurf]);
  useEffect(() => {
    if (lage === "fertig") {
      window.scrollTo(0, 0);
      kopf.current?.focus();
    }
  }, [lage]);

  const aendere = (nr: number, neu: Partial<Personenantwort>) => {
    setzeGeaendert(true);
    setzeEntwurf((e) => ({ ...e, personen: e.personen.map((p, i) => (i === nr ? { ...p, ...neu } : p)) }));
  };
  const etwasDa =
    entwurf.hinweis.trim() !== "" ||
    entwurf.personen.some((p) => p.fotos.length || p.nameDanach?.trim() || p.ehen.some(ausgefuellt) || p.kinder.some(ausgefuellt) || p.nochJemand.some(nochJemandDa) || Object.values(p.felder).some((w) => w.trim()));

  const schicke = async (): Promise<boolean> => {
    setzeLage("sendet");
    setzeMeldung("");
    try {
      const kennung = await kennungAus(geheim);
      const fotos = new Map(entwurf.personen.flatMap((p) => p.fotos).map((id) => [id, bilder[id]!.blob]));
      const paket = await packeAntwort({ schemaVersion: 1, zeit: new Date().toISOString(), ...entwurf }, fotos);
      await briefkasten.wirfEin(kennung, await versiegle(paket, formular.schluessel, kennung));
      try {
        localStorage.setItem(GESCHICKT + geheim, "1");
      } catch {
        // Ohne Speicher entfällt nur der Hinweis beim nächsten Öffnen.
      }
      setzeGeaendert(false);
      setzeLage("fertig");
      return true;
    } catch (fehler) {
      const grund = fehler instanceof BriefkastenFehler ? fehler.grund : "netz";
      setzeMeldung(
        grund === "ungueltig" ? "Dieser Link gilt nicht mehr. Bitte frag in der Familie nach einem neuen."
        : grund === "gross" ? "Die Fotos sind zusammen zu groß. Bitte nimm eines weg."
        : grund === "zuoft" ? "Du hast schon sehr oft geantwortet. Bitte melde dich direkt in der Familie."
        : "Das Abschicken hat nicht geklappt. Deine Eingaben sind noch da, bitte versuche es noch einmal.",
      );
      setzeLage("offen");
      return false;
    }
  };
  const sende = (e: FormEvent) => {
    e.preventDefault();
    if (!etwasDa) return setzeMeldung("Noch ist nichts ausgefüllt.");
    void schicke();
  };
  const { frage } = useVerlassensfrage(geaendert, "Deine Angaben sind noch nicht abgeschickt.", etwasDa && lage === "offen" ? { wort: "Abschicken", tu: schicke } : undefined);

  const [erste] = formular.personen;
  const vorname = erste!.name.split(" ")[0];
  if (lage === "fertig") {
    return (
      <Seite titel="Vielen Dank!" kopf={kopf}>
        <p className="flex items-start gap-2 text-lg"><Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />Deine Angaben sind unterwegs. Sie werden noch angesehen, bevor sie in den Stammbaum kommen.</p>
        <p className="mt-3">Ist dir noch etwas eingefallen? Schick das Formular einfach noch einmal ab. Es zählt die letzte Antwort.</p>
        <Button variant="outline" className="mt-4" onClick={() => setzeLage("offen")}>Noch etwas ändern</Button>
      </Seite>
    );
  }
  return (
    <Seite titel={erste!.verstorben ? `Weißt du etwas über ${erste!.name}?` : `Hallo ${vorname}!`}>
      <p className="text-lg">
        {erste!.verstorben ? "Im Stammbaum der Familie fehlen noch Angaben." : "Im Stammbaum der Familie fehlen noch ein paar Angaben zu dir."} Trag ein, was du weißt, und lass den Rest einfach leer.
      </p>
      <p className="mt-2 text-muted-foreground">Deine Antwort wird verschlüsselt. Lesen kann sie nur, wer den Stammbaum führt. Bitte schreib nichts über Krankheiten.</p>
      {frueher && <p className="mt-4 rounded-lg border-2 border-warten-rand bg-warten/50 px-3 py-2">Du hast hier schon einmal geantwortet. Eine neue Antwort ersetzt die alte. Trag deshalb bitte noch einmal alles ein und gib auch die Fotos wieder dazu.</p>}
      {frage}
      <form onSubmit={sende} className="mt-6 grid gap-6">
        {formular.personen.map((person, nr) => (
          <Abschnitt key={nr} person={person} erste={nr === 0} einzige={formular.personen.length === 1} wert={entwurf.personen[nr]!} onWert={(neu) => aendere(nr, neu)} bilder={bilder} onBilder={setzeBilder} />
        ))}
        <section className="grid gap-1.5 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <Label htmlFor="hinweis" className="text-base">Möchtest du sonst noch etwas sagen?</Label>
          <Textarea id="hinweis" rows={3} value={entwurf.hinweis} onChange={(e) => { setzeGeaendert(true); setzeEntwurf({ ...entwurf, hinweis: e.target.value }); }} />
        </section>
        <div>
          <Button type="submit" size="lg" disabled={lage === "sendet"}>{lage === "sendet" ? "Wird geschickt …" : "Abschicken"}</Button>
          <p role="alert" className="mt-3 font-medium text-destructive">{meldung}</p>
        </div>
      </form>
    </Seite>
  );
}

interface AbschnittProps {
  person: Formularperson;
  erste: boolean;
  einzige: boolean;
  wert: Personenantwort;
  onWert: (neu: Partial<Personenantwort>) => void;
  bilder: Bilder;
  onBilder: (wandle: (alt: Bilder) => Bilder) => void;
}

function Abschnitt({ person, erste, einzige, wert, onWert, bilder, onBilder }: AbschnittProps) {
  const id = useId();
  const du = erste && !person.verstorben;
  const vorname = person.name.split(" ")[0]!;
  const setze = (feld: Feld, w: string) => onWert({ felder: { ...wert.felder, [feld]: w } });
  return (
    <section aria-labelledby={`${id}-titel`} className="grid gap-5 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <div>
        <h2 id={`${id}-titel`} className="text-2xl font-semibold">{du ? (einzige ? "Über dich" : `${person.name}, das bist du`) : person.wer ? `${person.name} (${person.wer})` : person.name}</h2>
        {!du && !erste && <p className="text-muted-foreground">Nur wenn du etwas weißt.</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {person.felder.filter((f) => f !== "geschichte").map((feld) =>
          feld.endsWith("datum") ? (
            <DatumFeld key={feld} beschriftung={FELDER[feld]} {...(feld === "sterbedatum" ? { geburt: wert.felder.geburtsdatum } : { tod: wert.felder.sterbedatum })} wert={wert.felder[feld] ?? ""} onWert={(w) => setze(feld, w)} />
          ) : (
            <Textfeld key={feld} beschriftung={FELDER[feld]} hinweis={HINWEISE[feld]} wert={wert.felder[feld] ?? ""} onWert={(w) => setze(feld, w)} />
          ),
        )}
      </div>
      {person.ehen && (
        <Zeilen titel="Hochzeit" einzeln="Partnerin oder Partner" datum="Datum der Hochzeit" ort="Ort der Hochzeit" knopf="Hochzeit eintragen" zeilen={wert.ehen} onZeilen={(ehen) => onWert({ ehen })}
          danach={(z, setzeZeile) => (
            <>
              <ScheidungFelder beschriftung="Inzwischen geschieden" wert={z} onWert={setzeZeile} />
              <HeiratsnameFeld beschriftung={du ? "Dein Nachname danach" : `Nachname von ${vorname} danach`} eigener={person.nachname} anderer={z.nachname} wert={z.nameDanach ?? ""} onWert={(nameDanach) => setzeZeile({ nameDanach })} />
              <HeiratsnameFeld beschriftung={`Nachname von ${z.vorname.trim() || "Partnerin oder Partner"} danach`} eigener={z.nachname} anderer={person.nachname} wert={z.partnerDanach ?? ""} onWert={(partnerDanach) => setzeZeile({ partnerDanach })} />
            </>
          )}
        />
      )}
      {person.scheidung && <ScheidungOhneStammbaum ehen={wert.ehen} onEhen={(ehen) => onWert({ ehen })} />}
      {/* Wer oben eine Hochzeit einträgt, wird dort gefragt und nicht noch einmal. */}
      {person.nameDanach && (!person.ehen || !wert.ehen.length || !!wert.nameDanach) && (
        <HeiratsnameFeld beschriftung={du ? "Dein Nachname nach der Hochzeit" : `Nachname von ${vorname} nach der Hochzeit`} eigener={person.nachname} wert={wert.nameDanach ?? ""} onWert={(nameDanach) => onWert({ nameDanach })} />
      )}
      {person.kinder && (
        <Zeilen titel="Kinder" einzeln="Kind" datum="Geburtsdatum" ort="Geburtsort" knopf="Kind eintragen" zeilen={wert.kinder} onZeilen={(kinder) => onWert({ kinder })} />
      )}
      {person.nochJemand && <NochJemandFelder name={person.name} du={du} zeilen={wert.nochJemand} onZeilen={(nochJemand) => onWert({ nochJemand })} />}
      {person.felder.includes("geschichte") && (
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-geschichte`} className="text-base">{du ? "Erzähl ein paar Zeilen über dich" : "Was soll man über diesen Menschen wissen?"}</Label>
          <Textarea id={`${id}-geschichte`} rows={5} value={wert.felder.geschichte ?? ""} onChange={(e) => setze("geschichte", e.target.value)} />
        </div>
      )}
      <Fotowahl name={person.name} fotos={wert.fotos} onFotos={(fotos) => onWert({ fotos })} bilder={bilder} onBilder={onBilder} />
    </section>
  );
}

const HINWEISE: Partial<Record<Feld, string>> = { wohnort: "Nur der Ort, keine Adresse", geburtsname: "Der Name vor der ersten Hochzeit" };

function Seite({ titel, kopf, children }: { titel: string; kopf?: React.Ref<HTMLHeadingElement>; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8 lg:py-16">
      <h1 ref={kopf} tabIndex={-1} className="mb-3 text-4xl font-semibold outline-none wrap-break-word">{titel}</h1>
      {children}
      <DatenschutzLink className="mt-8" />
    </main>
  );
}
