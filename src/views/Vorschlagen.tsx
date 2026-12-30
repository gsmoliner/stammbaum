import { Check, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { DatumFeld } from "@/components/DatumFeld";
import { EigeneBeitraege } from "@/components/EigeneBeitraege";
import { Fotowahl, type Bilder } from "@/components/Fotowahl";
import { NichtGefunden } from "@/components/NichtGefunden";
import { NochJemandFelder } from "@/components/NochJemandFelder";
import { ScheidungFelder, ScheidungVonBekannten } from "@/components/ScheidungFelder";
import { Textfeld } from "@/components/Textfeld";
import { Haken } from "@/components/VerstorbenFelder";
import { Zeilen } from "@/components/Zeilen";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { gastImFenster } from "@/lib/gast";
import { HeiratsnameFeld } from "@/components/HeiratsnameFeld";
import type { Schlitz } from "@/lib/paket";
import { neuesGeheimnis } from "@/lib/umschlag";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { schickeVorschlag, useAbsender, vorschlagsfehler } from "@/lib/vorschlag";
import { ereignis, familienVon, kurzName, partnerIn } from "@/model/abfragen";
import { ausgefuellt, bisher, FELDER, HOECHSTENS_FOTOS, JA, HOECHSTENS_FOTOS_GAST, leereAntwort, LEERE_ZEILE, type Feld, type Personenantwort } from "@/model/ergaenzung";
import { LEERE_PERSON, nochJemandDa } from "@/model/nochjemand";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Was sich genau eintragen lässt. Offen ist anfangs nichts davon, damit die Seite am Handy kurz bleibt. */
const TEILE = {
  name: { titel: "Name", felder: ["vorname", "nachname", "geburtsname"] },
  geburt: { titel: "Geburt", felder: ["geburtsdatum", "geburtsort"] },
  tod: { titel: "Tod", felder: ["verstorben", "sterbedatum", "sterbeort"] },
  hochzeit: { titel: "Hochzeit", felder: [] },
  scheidung: { titel: "Scheidung", felder: [] },
  kinder: { titel: "Kinder", felder: [] },
  nochJemand: { titel: "Fehlende Person", felder: [] },
  beruf: { titel: "Beruf", felder: ["beruf", "ausbildung"] },
  wohnort: { titel: "Wohnort", felder: ["wohnort"] },
  geschichte: { titel: "Geschichte", felder: ["geschichte"] },
  fotos: { titel: "Fotos", felder: [] },
} as const satisfies Record<string, { titel: string; felder: readonly Feld[] }>;
type Teil = keyof typeof TEILE;

interface Entwurf {
  angaben: Personenantwort;
  offen: Teil[];
  hinweis: string;
  quelle: string;
}

const LAENGSTER_TEXT = 20_000;

function liesEntwurf(name: string): Entwurf {
  const leer: Entwurf = { angaben: leereAntwort(), offen: [], hinweis: "", quelle: "" };
  try {
    const e = { ...leer, ...(JSON.parse(sessionStorage.getItem(name) ?? "null") as Entwurf | null) };
    // Bilder sind dafür zu groß.
    return { ...e, angaben: { ...e.angaben, fotos: [] } };
  } catch {
    return leer;
  }
}

/** Gast im Familien-Link schlägt zu einer Person etwas vor. In den Stammbaum kommt es erst, wenn der Eigentümer es übernimmt. */
export function Vorschlagen({ schlitz }: { schlitz: Schlitz }) {
  const { id = "" } = useParams();
  const { baum } = useStand();
  const person = baum.personen[id];
  return person ? <Bogen key={id} person={person} schlitz={schlitz} /> : <NichtGefunden />;
}

function Bogen({ person, schlitz }: { person: Person; schlitz: Schlitz }) {
  const { baum, gast } = useStand();
  const mitbau = gast?.mitbau;
  const speicher = `vorschlag-${schlitz.kennung}-${person.id}`;
  const [entwurf, setzeEntwurf] = useState(() => liesEntwurf(speicher));
  const ich = gastImFenster()?.ich;
  const [von, setzeVon] = useAbsender(baum, mitbau?.name);
  const [bilder, setzeBilder] = useState<Bilder>({});
  const [lage, setzeLage] = useState<"offen" | "sendet" | "fertig">("offen");
  const [meldung, setzeMeldung] = useState("");
  const kopf = useRef<HTMLHeadingElement>(null);
  // Bleibt bei einem zweiten Versuch gleich: Kam der erste doch an, liegt der Vorschlag trotzdem nur einmal da.
  const brief = useRef("");

  useEffect(() => {
    if (lage !== "fertig") sessionStorage.setItem(speicher, JSON.stringify(entwurf));
  }, [speicher, entwurf, lage]);
  useEffect(() => {
    if (lage === "fertig") {
      window.scrollTo(0, 0);
      kopf.current?.focus();
    }
  }, [lage]);

  const name = kurzName(person);
  const { angaben, offen } = entwurf;
  const aendere = (neu: Partial<Personenantwort>) => setzeEntwurf((e) => ({ ...e, angaben: { ...e.angaben, ...neu } }));
  const hoechstens = mitbau ? HOECHSTENS_FOTOS : HOECHSTENS_FOTOS_GAST;
  const paare = familienVon(baum, person).flatMap((f) => {
    const partner = partnerIn(baum, f, person);
    return partner && !ereignis(f, "scheidung") ? [{ familieId: f.id, vorname: partner.vorname, nachname: partner.nachname, name: kurzName(partner) }] : [];
  });
  // Scheidungen von schon Eingetragenen haben ihren eigenen Teil.
  const hochzeiten = angaben.ehen.filter((e) => !e.familieId);
  const scheidungen = angaben.ehen.filter((e) => e.familieId);
  // Beim Mitbauen steht für Kinder „+“ im Stammbaum und hier „Fehlende Person“.
  const teile = (Object.keys(TEILE) as Teil[]).filter((t) => (t !== "tod" || person.id !== ich) && (t !== "kinder" || !mitbau) && (t !== "scheidung" || paare.length > 0));
  const schalte = (teil: Teil) =>
    setzeEntwurf((e) => {
      if (e.offen.includes(teil)) return { ...e, offen: e.offen.filter((t) => t !== teil) };
      const a = e.angaben;
      return {
        ...e,
        offen: [...e.offen, teil],
        angaben: {
          ...a,
          ...(teil === "hochzeit" && !a.ehen.some((z) => !z.familieId) && { ehen: [...a.ehen, LEERE_ZEILE] }),
          ...(teil === "kinder" && !a.kinder.length && { kinder: [LEERE_ZEILE] }),
          ...(teil === "nochJemand" && !a.nochJemand.length && { nochJemand: [LEERE_PERSON] }),
        },
      };
    });

  /** Nur was zu sehen ist: Wer einen Teil wieder zuklappt, will ihn nicht schicken. */
  const zuSchicken = (): Personenantwort => {
    const felder = offen.flatMap((t): readonly Feld[] => TEILE[t].felder);
    return {
      ...leereAntwort(),
      felder: Object.fromEntries(felder.flatMap((f) => (angaben.felder[f]?.trim() ? [[f, angaben.felder[f]]] : []))),
      ehen: [...(offen.includes("hochzeit") ? hochzeiten.filter(ausgefuellt) : []), ...(offen.includes("scheidung") ? scheidungen : [])],
      kinder: offen.includes("kinder") ? angaben.kinder.filter(ausgefuellt) : [],
      nochJemand: offen.includes("nochJemand") ? angaben.nochJemand.filter(nochJemandDa) : [],
      fotos: offen.includes("fotos") ? angaben.fotos : [],
    };
  };

  /** Sonst fiele Ausgefülltes beim Abschicken wortlos weg. */
  const nichtDabei = teile.filter((t) => {
    if (offen.includes(t)) return false;
    return t === "hochzeit" ? hochzeiten.some(ausgefuellt)
      : t === "scheidung" ? scheidungen.length > 0
      : t === "kinder" ? angaben.kinder.some(ausgefuellt)
      : t === "nochJemand" ? angaben.nochJemand.some(nochJemandDa)
      : t === "fotos" ? angaben.fotos.length > 0
      : TEILE[t].felder.some((f) => angaben.felder[f]?.trim());
  });

  const schicke = async (): Promise<boolean> => {
    const inhalt = zuSchicken();
    const etwasDa = entwurf.hinweis.trim() || Object.keys(inhalt.felder).length || inhalt.ehen.length || inhalt.kinder.length || inhalt.nochJemand.length || inhalt.fotos.length;
    const fehlt = !etwasDa ? "Noch ist nichts ausgefüllt." : !von.trim() ? "Bitte schreib noch deinen Namen dazu." : "";
    if (fehlt) {
      setzeMeldung(fehlt);
      return false;
    }
    setzeLage("sendet");
    setzeMeldung("");
    try {
      brief.current ||= neuesGeheimnis();
      const { hinweis, quelle } = entwurf;
      await schickeVorschlag(schlitz, brief.current, { personId: person.id, von, quelle, hinweis, angaben: inhalt }, new Map(inhalt.fotos.map((f) => [f, bilder[f]!.blob])));
      brief.current = "";
      sessionStorage.removeItem(speicher);
      setzeLage("fertig");
      return true;
    } catch (fehler) {
      setzeMeldung(vorschlagsfehler(fehler));
      setzeLage("offen");
      return false;
    }
  };
  // Der Text bleibt bis zum Schließen des Fensters stehen, die Fotos nicht. Zugeklappte gingen nicht mit.
  const { frage } = useVerlassensfrage(
    lage !== "fertig" && angaben.fotos.length > 0, "Die Fotos sind noch nicht abgeschickt und gehen verloren.",
    offen.includes("fotos") && lage === "offen" ? { wort: "Abschicken", tu: schicke } : undefined,
  );

  const zurueck = <Link to={`/person/${person.id}`}>Zurück zu {name}</Link>;
  if (lage === "fertig") {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
        <h1 ref={kopf} tabIndex={-1} className="text-3xl font-semibold outline-none sm:text-4xl">Vielen Dank!</h1>
        <p className="mt-3 flex items-start gap-2 text-lg"><Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />Dein Vorschlag ist unterwegs. Er wird noch angesehen, bevor er in den Stammbaum kommt.</p>
        <EigeneBeitraege person={person} className="mt-5" />
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild>{zurueck}</Button>
          <Button variant="outline" onClick={() => { setzeEntwurf(liesEntwurf(speicher)); setzeLage("offen"); }}>Noch etwas vorschlagen</Button>
        </div>
      </div>
    );
  }

  /** Eben Geschriebenes geht vor dem, was schon im Stammbaum steht. */
  const daneben = (f: Feld) => angaben.felder[f]?.trim() || bisher(person, f);
  const feld = (f: Feld) => {
    if (f === "geburtsname" && person.geschlecht === "m") return null;
    const jetzt = bisher(person, f);
    const setze = (w: string) => aendere({ felder: { ...angaben.felder, [f]: w } });
    const wert = angaben.felder[f] ?? "";
    if (f === "verstorben") {
      return jetzt ? null : (
        <div key={f} className="sm:col-span-2">
          <Haken beschriftung={FELDER[f]} an={wert === JA} onAn={(ja) => setze(ja ? JA : "")} />
          <p className="text-muted-foreground">Das genügt auch ohne Datum.</p>
        </div>
      );
    }
    if (f === "geschichte") {
      return (
        <div key={f} className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="geschichte">Was soll man über diesen Menschen wissen?</Label>
          <Textarea id="geschichte" rows={5} maxLength={LAENGSTER_TEXT} value={wert} onChange={(e) => setze(e.target.value)} />
        </div>
      );
    }
    if (f.endsWith("datum")) {
      return (
        <div key={f}>
          <DatumFeld beschriftung={FELDER[f]} {...(f === "sterbedatum" ? { geburt: daneben("geburtsdatum") } : { tod: daneben("sterbedatum") })} wert={wert} onWert={setze} />
          {jetzt && <p className="text-muted-foreground">Jetzt steht da: {jetzt}</p>}
        </div>
      );
    }
    return <Textfeld key={f} beschriftung={FELDER[f]} hinweis={jetzt ? `Jetzt steht da: ${jetzt}` : f === "wohnort" ? "Nur der Ort, keine Adresse" : undefined} wert={wert} onWert={setze} />;
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold wrap-break-word sm:text-4xl">Etwas zu {name}</h1>
      <form onSubmit={(e) => { e.preventDefault(); void schicke(); }} className="mt-4 grid gap-5">
        <div className="grid gap-1.5">
          <Label htmlFor="hinweis" className="text-base">Was fehlt oder stimmt nicht?</Label>
          <Textarea id="hinweis" rows={3} maxLength={LAENGSTER_TEXT} value={entwurf.hinweis} onChange={(e) => setzeEntwurf({ ...entwurf, hinweis: e.target.value })} aria-describedby="hinweis-dazu" />
          <p id="hinweis-dazu" className="text-muted-foreground">Schreib es einfach auf. Bitte nichts über Krankheiten.</p>
        </div>
        <fieldset>
          <legend className="mb-2 font-medium">Oder genau eintragen</legend>
          <div className="flex flex-wrap gap-2">
            {teile.map((t) => (
              <Button key={t} type="button" variant={offen.includes(t) ? "default" : "outline"} className="min-h-11" aria-expanded={offen.includes(t)} onClick={() => schalte(t)}>
                {offen.includes(t) ? <Minus aria-hidden="true" /> : <Plus aria-hidden="true" />}{TEILE[t].titel}
              </Button>
            ))}
          </div>
        </fieldset>
        {teile.filter((t) => offen.includes(t)).map((t) => (
          <section key={t} aria-label={TEILE[t].titel} className="rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
            {t === "hochzeit" ? (
              <Zeilen titel="Hochzeit" einzeln="Partnerin oder Partner" datum="Datum der Hochzeit" ort="Ort der Hochzeit" knopf="Hochzeit eintragen" zeilen={hochzeiten} onZeilen={(neu) => aendere({ ehen: [...neu, ...scheidungen] })}
                danach={(z, setzeZeile) => (
                  <>
                    <ScheidungFelder beschriftung="Inzwischen geschieden" wert={z} onWert={setzeZeile} />
                    <HeiratsnameFeld beschriftung={`Nachname von ${person.vorname || name} danach`} eigener={person.nachname} anderer={z.nachname} wert={z.nameDanach ?? ""} onWert={(nameDanach) => setzeZeile({ nameDanach })} />
                    <HeiratsnameFeld beschriftung={`Nachname von ${z.vorname.trim() || "Partnerin oder Partner"} danach`} eigener={z.nachname} anderer={person.nachname} wert={z.partnerDanach ?? ""} onWert={(partnerDanach) => setzeZeile({ partnerDanach })} />
                  </>
                )}
              />
            ) : t === "scheidung" ? (
              <ScheidungVonBekannten paare={paare} ehen={scheidungen} onEhen={(neu) => aendere({ ehen: [...hochzeiten, ...neu] })} />
            ) : t === "kinder" ? (
              <Zeilen titel="Kinder" einzeln="Kind" datum="Geburtsdatum" ort="Geburtsort" knopf="Kind eintragen" zeilen={angaben.kinder} onZeilen={(kinder) => aendere({ kinder })} />
            ) : t === "nochJemand" ? (
              <NochJemandFelder name={name} du={false} siehtStammbaum zeilen={angaben.nochJemand} onZeilen={(nochJemand) => aendere({ nochJemand })} />
            ) : t === "fotos" ? (
              <>
                <Fotowahl name={name} fotos={angaben.fotos} onFotos={(fotos) => aendere({ fotos })} bilder={bilder} onBilder={setzeBilder} hoechstens={hoechstens} />
                <p className="mt-2 text-muted-foreground">Höchstens {hoechstens} Fotos auf einmal. Bitte nur solche, auf denen alle einverstanden wären.</p>
              </>
            ) : (
              <>
                <h2 className="mb-3 text-xl font-semibold">{TEILE[t].titel}</h2>
                <div className="grid gap-4 sm:grid-cols-2">{TEILE[t].felder.map(feld)}</div>
              </>
            )}
          </section>
        ))}
        <div className="grid gap-4 sm:grid-cols-2">
          {!mitbau && <Textfeld beschriftung="Dein Name" wert={von} onWert={setzeVon} />}
          <Textfeld beschriftung="Woher weißt du das? (freiwillig)" wert={entwurf.quelle} onWert={(quelle) => setzeEntwurf({ ...entwurf, quelle })} />
        </div>
        <div>
          {nichtDabei.length > 0 && <p role="status" className="mb-3 font-medium">Zugeklappt und deshalb nicht dabei: {nichtDabei.map((t) => TEILE[t].titel).join(", ")}. Zum Mitschicken oben wieder aufklappen.</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="lg" disabled={lage === "sendet"}>{lage === "sendet" ? "Wird geschickt …" : "Abschicken"}</Button>
            <Button asChild size="lg" variant="outline"><Link to={`/person/${person.id}`}>Abbrechen</Link></Button>
          </div>
          <p role="alert" className="mt-3 font-medium text-destructive">{meldung}</p>
          <p className="text-muted-foreground">Lesen kann das nur, wer den Stammbaum führt. Von selbst ändert sich darin nichts. Wird etwas übernommen, steht dein Name in der Familie unter „Neu in der Familie“.</p>
        </div>
      </form>
      {frage}
    </div>
  );
}
