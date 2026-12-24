import { Check, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { DatumFeld } from "@/components/DatumFeld";
import { FotoAufnehmen } from "@/components/FotoAufnehmen";
import { HeiratsnameFeld } from "@/components/HeiratsnameFeld";
import { NochJemandFelder } from "@/components/NochJemandFelder";
import { Textfeld } from "@/components/Textfeld";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { verkleinere } from "@/lib/bild";
import { briefkasten, BriefkastenFehler } from "@/lib/briefkasten";
import { packeAntwort } from "@/lib/ergaenzungspaket";
import { istGeheimnis, kennungAus, oeffneBitte, versiegle } from "@/lib/umschlag";
import { ausgefuellt, FELDER, HOECHSTENS_FOTOS, type Ehe, type Feld, type Formular, type Formularperson, type Personenantwort } from "@/model/ergaenzung";
import { nochJemandDa } from "@/model/nochjemand";
import type { Geschlecht } from "@/model/typen";

type Bilder = Record<string, { blob: Blob; adresse: string }>;

const leereZeile: Ehe = { vorname: "", nachname: "", geschlecht: "u", datum: "", ort: "" };
const leer = (): Personenantwort => ({ felder: {}, ehen: [], kinder: [], nochJemand: [], fotos: [] });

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
    if (e?.personen.length === anzahl) return { ...e, personen: e.personen.map((p) => ({ ...leer(), ...p, fotos: [] })) };
  } catch {
    // Unlesbar: neu beginnen.
  }
  return { personen: Array.from({ length: anzahl }, leer), hinweis: "" };
}

function Bogen({ geheim, formular }: { geheim: string; formular: Formular }) {
  const name = `ergaenzen-${geheim}`;
  const [entwurf, setzeEntwurf] = useState(() => liesEntwurf(name, formular.personen.length));
  const [bilder, setzeBilder] = useState<Bilder>({});
  const [lage, setzeLage] = useState<"offen" | "sendet" | "fertig">("offen");
  const [meldung, setzeMeldung] = useState("");
  const kopf = useRef<HTMLHeadingElement>(null);

  useEffect(() => sessionStorage.setItem(name, JSON.stringify(entwurf)), [name, entwurf]);
  useEffect(() => {
    if (lage === "fertig") {
      window.scrollTo(0, 0);
      kopf.current?.focus();
    }
  }, [lage]);

  const aendere = (nr: number, neu: Partial<Personenantwort>) =>
    setzeEntwurf((e) => ({ ...e, personen: e.personen.map((p, i) => (i === nr ? { ...p, ...neu } : p)) }));
  const etwasDa =
    entwurf.hinweis.trim() !== "" ||
    entwurf.personen.some((p) => p.fotos.length || p.nameDanach?.trim() || p.ehen.some(ausgefuellt) || p.kinder.some(ausgefuellt) || p.nochJemand.some(nochJemandDa) || Object.values(p.felder).some((w) => w.trim()));

  const sende = async (e: FormEvent) => {
    e.preventDefault();
    if (!etwasDa) return setzeMeldung("Noch ist nichts ausgefüllt.");
    setzeLage("sendet");
    setzeMeldung("");
    try {
      const kennung = await kennungAus(geheim);
      const fotos = new Map(entwurf.personen.flatMap((p) => p.fotos).map((id) => [id, bilder[id]!.blob]));
      const paket = await packeAntwort({ schemaVersion: 1, zeit: new Date().toISOString(), ...entwurf }, fotos);
      await briefkasten.wirfEin(kennung, await versiegle(paket, formular.schluessel, kennung));
      setzeLage("fertig");
    } catch (fehler) {
      const grund = fehler instanceof BriefkastenFehler ? fehler.grund : "netz";
      setzeMeldung(
        grund === "ungueltig" ? "Dieser Link gilt nicht mehr. Bitte frag in der Familie nach einem neuen."
        : grund === "gross" ? "Die Fotos sind zusammen zu groß. Bitte nimm eines weg."
        : grund === "zuoft" ? "Du hast schon sehr oft geantwortet. Bitte melde dich direkt in der Familie."
        : "Das Abschicken hat nicht geklappt. Deine Eingaben sind noch da, bitte versuche es noch einmal.",
      );
      setzeLage("offen");
    }
  };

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
      <form onSubmit={(e) => void sende(e)} className="mt-6 grid gap-6">
        {formular.personen.map((person, nr) => (
          <Abschnitt key={nr} person={person} erste={nr === 0} einzige={formular.personen.length === 1} wert={entwurf.personen[nr]!} onWert={(neu) => aendere(nr, neu)} bilder={bilder} onBilder={setzeBilder} />
        ))}
        <section className="grid gap-1.5 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <Label htmlFor="hinweis" className="text-base">Möchtest du sonst noch etwas sagen?</Label>
          <Textarea id="hinweis" rows={3} value={entwurf.hinweis} onChange={(e) => setzeEntwurf({ ...entwurf, hinweis: e.target.value })} />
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
            <DatumFeld key={feld} beschriftung={FELDER[feld]} wert={wert.felder[feld] ?? ""} onWert={(w) => setze(feld, w)} />
          ) : (
            <Textfeld key={feld} beschriftung={FELDER[feld]} hinweis={HINWEISE[feld]} wert={wert.felder[feld] ?? ""} onWert={(w) => setze(feld, w)} />
          ),
        )}
      </div>
      {person.ehen && (
        <Zeilen titel="Hochzeit" einzeln="Partnerin oder Partner" datum="Datum der Hochzeit" ort="Ort der Hochzeit" knopf="Hochzeit eintragen" zeilen={wert.ehen} onZeilen={(ehen) => onWert({ ehen })}
          danach={(z, setzeZeile) => (
            <>
              <HeiratsnameFeld beschriftung={du ? "Dein Nachname danach" : `Nachname von ${vorname} danach`} eigener={person.nachname} anderer={z.nachname} wert={z.nameDanach ?? ""} onWert={(nameDanach) => setzeZeile({ nameDanach })} />
              <HeiratsnameFeld beschriftung={`Nachname von ${z.vorname.trim() || "Partnerin oder Partner"} danach`} eigener={z.nachname} anderer={person.nachname} wert={z.partnerDanach ?? ""} onWert={(partnerDanach) => setzeZeile({ partnerDanach })} />
            </>
          )}
        />
      )}
      {/* Wer oben eine Hochzeit einträgt, wird dort gefragt und nicht noch einmal. */}
      {person.nameDanach && (!wert.ehen.length || !!wert.nameDanach) && (
        <HeiratsnameFeld beschriftung={du ? "Dein Nachname nach der Heirat" : `Nachname von ${vorname} nach der Heirat`} eigener={person.nachname} wert={wert.nameDanach ?? ""} onWert={(nameDanach) => onWert({ nameDanach })} />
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

const HINWEISE: Partial<Record<Feld, string>> = { wohnort: "Nur der Ort, keine Adresse", geburtsname: "Der Name vor der ersten Heirat" };

interface ZeilenProps {
  titel: string;
  einzeln: string;
  datum: string;
  ort: string;
  knopf: string;
  zeilen: Ehe[];
  onZeilen: (zeilen: Ehe[]) => void;
  /** Weitere Felder je Zeile. */
  danach?: (zeile: Ehe, setze: (neu: Partial<Ehe>) => void) => ReactNode;
}

function Zeilen({ titel, einzeln, datum, ort, knopf, zeilen, onZeilen, danach }: ZeilenProps) {
  const id = useId();
  const setze = (nr: number, neu: Partial<Ehe>) => onZeilen(zeilen.map((z, i) => (i === nr ? { ...z, ...neu } : z)));
  return (
    <div>
      <h3 className="mb-2 text-xl font-semibold">{titel}</h3>
      {zeilen.map((z, nr) => (
        <fieldset key={nr} className="mb-4 grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
          <legend className="px-1 font-medium">{zeilen.length > 1 ? `${einzeln} ${nr + 1}` : einzeln}</legend>
          <Textfeld beschriftung="Vorname" wert={z.vorname} onWert={(vorname) => setze(nr, { vorname })} />
          <Textfeld beschriftung="Nachname" wert={z.nachname} onWert={(nachname) => setze(nr, { nachname })} />
          <DatumFeld beschriftung={datum} wert={z.datum} onWert={(d) => setze(nr, { datum: d })} />
          <Textfeld beschriftung={ort} wert={z.ort} onWert={(o) => setze(nr, { ort: o })} />
          <div className="grid content-start gap-1.5">
            <Label htmlFor={`${id}-${nr}`}>Geschlecht</Label>
            <NativeSelect id={`${id}-${nr}`} value={z.geschlecht} onChange={(e) => setze(nr, { geschlecht: e.target.value as Geschlecht })}>
              <NativeSelectOption value="u">Keine Angabe</NativeSelectOption>
              <NativeSelectOption value="w">Weiblich</NativeSelectOption>
              <NativeSelectOption value="m">Männlich</NativeSelectOption>
            </NativeSelect>
          </div>
          {danach?.(z, (neu) => setze(nr, neu))}
          <Button type="button" variant="ghost" className="justify-self-start self-end px-2" onClick={() => onZeilen(zeilen.filter((_, i) => i !== nr))}><Trash2 aria-hidden="true" />Entfernen</Button>
        </fieldset>
      ))}
      <Button type="button" variant="outline" onClick={() => onZeilen([...zeilen, leereZeile])}><Plus aria-hidden="true" />{knopf}</Button>
    </div>
  );
}

function Fotowahl({ name, fotos, onFotos, bilder, onBilder }: { name: string; fotos: string[]; onFotos: (fotos: string[]) => void; bilder: Bilder; onBilder: AbschnittProps["onBilder"] }) {
  const id = useId();
  const [meldung, setzeMeldung] = useState("");
  const nimm = async (dateien: File[]) => {
    if (!dateien.length) return;
    const passen = dateien.slice(0, HOECHSTENS_FOTOS - fotos.length);
    setzeMeldung("Fotos werden vorbereitet …");
    const neue: Bilder = {};
    let nicht = 0;
    for (const datei of passen) {
      try {
        const blob = await verkleinere(datei);
        neue[`b${crypto.getRandomValues(new Uint32Array(2)).join("")}`] = { blob, adresse: URL.createObjectURL(blob) };
      } catch {
        nicht++;
      }
    }
    onBilder((alt) => ({ ...alt, ...neue }));
    onFotos([...fotos, ...Object.keys(neue)]);
    setzeMeldung(nicht ? "Ein Bildformat kennt der Browser nicht." : dateien.length > passen.length ? `Höchstens ${HOECHSTENS_FOTOS} Fotos auf einmal.` : "");
  };
  return (
    <div>
      <h3 className="mb-2 text-xl font-semibold">Fotos</h3>
      {fotos.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-3">
          {fotos.map((f, i) => (
            <li key={f} className="grid justify-items-center gap-1">
              <img src={bilder[f]?.adresse} alt={`Foto ${i + 1} zu ${name}`} className="h-32 max-w-48 rounded-lg border object-cover" />
              <Button type="button" variant="ghost" className="px-2" aria-label={`Foto ${i + 1} entfernen`} onClick={() => onFotos(fotos.filter((x) => x !== f))}><Trash2 aria-hidden="true" />Entfernen</Button>
            </li>
          ))}
        </ul>
      )}
      {fotos.length < HOECHSTENS_FOTOS && (
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" className="border-dashed border-input bg-card has-focus-visible:ring-[3px] has-focus-visible:ring-ring">
            <label htmlFor={id} className="cursor-pointer">
              <ImagePlus aria-hidden="true" />
              Foto dazugeben
              <input
                id={id}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                // Sonst bliebe dieselbe Datei beim zweiten Mal unbemerkt.
                onClick={(e) => (e.currentTarget.value = "")}
                onChange={(e) => void nimm([...(e.target.files ?? [])])}
              />
            </label>
          </Button>
          <FotoAufnehmen zusatz={`zu ${name}`} onDatei={(d) => void nimm([d])} />
        </div>
      )}
      <p role="status" className="mt-2">{meldung}</p>
    </div>
  );
}

function Seite({ titel, kopf, children }: { titel: string; kopf?: React.Ref<HTMLHeadingElement>; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8 lg:py-16">
      <h1 ref={kopf} tabIndex={-1} className="mb-3 text-4xl font-semibold outline-none wrap-break-word">{titel}</h1>
      {children}
      <DatenschutzLink className="mt-8" />
    </main>
  );
}
