import { Check, Clock, ExternalLink, X } from "lucide-react";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Kirchenbuchbild } from "@/components/Kirchenbuchbild";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useEintragstexte } from "@/lib/eintragstexte";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { cn } from "@/lib/utils";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { neueId } from "@/model/bearbeiten";
import {
  alsPerson, artVon, entscheide, FUNDART, fundname, istEntschieden, mitTexten, personNach, personZu, SICHERHEIT, skizze, uebernimmFund, zeilenZu, zieleVon,
  type Entscheidung, type Fund, type Fundart, type Fundstand, type Fundzeile, type Kaestchen, type Lage, type Quelle, type Sicherheit,
} from "@/model/funde";
import { ROLLEN } from "@/model/nochjemand";
import { useStand } from "@/stand/kontext";

const FARBE: Record<Sicherheit, string> = {
  sicher: "border-primary bg-accent text-accent-foreground",
  wahrscheinlich: "border-warten-rand bg-warten",
  unsicher: "border-dashed border-input bg-card",
};

const MARKE = "inline-block shrink-0 rounded-full border-2 px-3 py-0.5 font-medium";

/** Wie sicher die Recherche ist. Auf der Karte mit „Fund“ davor, sonst klänge „Sicher“ neben „Abweichung“ widersprüchlich. */
export function Einstufung({ wert, kurz }: { wert: Sicherheit; kurz?: boolean }) {
  return <span className={cn(MARKE, FARBE[wert])}>{kurz ? SICHERHEIT[wert] : `Fund ${SICHERHEIT[wert].toLowerCase()}`}</span>;
}

export function Artmarke({ art }: { art: Fundart }) {
  return <span className={cn(MARKE, art === "abweichung" ? "border-destructive text-destructive" : "border-input bg-card")}>{FUNDART[art]}</span>;
}

const LAGE: Record<Lage, string> = {
  offen: "",
  wartet: "Kommt danach",
  spaeter: "Später",
  uebernommen: "Übernommen",
  verworfen: "Verworfen",
  entfallen: "Entfällt",
};

interface Props {
  fund: Fund;
  lage: Lage;
  stand: Fundstand;
  /** Speichert eine Entscheidung; schlägt es fehl, bleibt alles, wie es war. */
  onAendere: (wandle: (stand: Fundstand) => Fundstand) => Promise<void>;
}

/** Ein Fund zum Entscheiden. Offene stehen ausgeklappt da, der Rest als eine Zeile. */
export function Fundkarte({ fund, lage, stand, onAendere }: Props) {
  const { baum } = useStand();
  const bezug = fund.zu ?? fund.person!;
  const davor = stand.funde.find((f) => f.id === bezug);
  const person = personZu(baum, stand, bezug).person;
  const bekannt = stand.bekannte[bezug];
  const wer = person ? kurzName(person) : davor ? fundname(davor) : [bekannt?.vorname, bekannt?.nachname].filter(Boolean).join(" ");
  const titel = fund.nurHinweis ? `Hinweis zu ${wer}` : fund.rolle ? fundname(fund) : `Angabe zu ${wer}`;
  const jahre = fund.rolle ? lebensjahre(alsPerson(fund)) : "";
  const unter = fund.rolle && [`${ROLLEN[fund.rolle].name} von ${wer}`, jahre !== "Daten unbekannt" && jahre].filter(Boolean).join(" · ");
  // Nach dem Entscheiden verglichen, wäre jeder übernommene Fund eine „Ergänzung“.
  const marken = !istEntschieden(lage) && (
    <div className="flex flex-wrap gap-2"><Artmarke art={artVon(baum, stand, fund)} /><Einstufung wert={fund.sicherheit} /></div>
  );

  if (lage === "offen") {
    return (
      <li className="rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
        {marken}
        <h2 className="mt-2 text-2xl font-semibold wrap-break-word">{titel}</h2>
        {unter && <p className="text-lg wrap-break-word">{unter}</p>}
        <Entscheiden fund={fund} stand={stand} onAendere={onAendere} />
      </li>
    );
  }
  const neuePerson = lage === "uebernommen" ? baum.personen[stand.entscheidungen[fund.id]?.personId ?? ""] : undefined;
  return (
    <li className="rounded-xl border bg-card px-5 shadow-sm kompakt:px-4">
      <details>
        <summary className="min-h-14 cursor-pointer py-3 leading-snug outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
          <strong>{titel}</strong>
          <span className="text-muted-foreground">{unter && ` · ${unter}`} · {LAGE[lage]}</span>
        </summary>
        <div className="pb-5 kompakt:pb-4">
          {marken}
          {lage === "wartet" && <p className="mt-2 font-medium">Zu entscheiden, sobald {wer} übernommen ist.</p>}
          {lage === "entfallen" && <p className="font-medium">{wer} ist verworfen, damit entfällt auch dieser Fund.</p>}
          {neuePerson && <p><Link to={`/person/${neuePerson.id}`} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{kurzName(neuePerson)} ansehen</Link></p>}
          {lage === "spaeter" ? (
            <Entscheiden fund={fund} stand={stand} onAendere={onAendere} zurueckgestellt />
          ) : (
            <>
              <Skizze fund={fund} stand={stand} />
              <Angabenliste zeilen={zeilenZu(baum, stand, fund, undefined)} />
              <Belege fund={fund} />
            </>
          )}
          {(lage === "uebernommen" || lage === "verworfen") && <Nochmal fund={fund} onAendere={onAendere} />}
        </div>
      </details>
    </li>
  );
}

function Nochmal({ fund, onAendere }: Pick<Props, "fund" | "onAendere">) {
  const [arbeitet, setzeArbeitet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const vor = async () => {
    setzeArbeitet(true);
    setzeFehler("");
    await onAendere((s) => entscheide(s, fund.id, undefined)).catch(() => setzeFehler("Google Drive ist gerade nicht erreichbar. Bitte versuche es noch einmal."));
    setzeArbeitet(false);
  };
  return (
    <>
      <Button variant="outline" className="mt-4" disabled={arbeitet} aria-label={`${fundname(fund)}: Noch einmal vorlegen`} onClick={() => void vor()}>Noch einmal vorlegen</Button>
      <p role="alert" className="mt-2 font-medium text-destructive empty:hidden">{fehler}</p>
    </>
  );
}

/** Was eingetragen würde, Belege und die drei Knöpfe; auch im Fenster an der Lücke im Stammbaum. */
export function Entscheiden({ fund, stand, onAendere, zurueckgestellt, fest }: Omit<Props, "lage"> & { zurueckgestellt?: boolean; /** Im Fenster: Die Knöpfe bleiben beim Rollen unten stehen. */ fest?: boolean }) {
  const { baum, aendere, urheber } = useStand();
  const id = useId();
  const { ziele, aehnliche, besetzt } = useMemo(() => zieleVon(baum, stand, fund), [baum, stand, fund]);
  const [gewaehlt, setzeGewaehlt] = useState<string>();
  const ziel = ziele.some((z) => z.wert === gewaehlt) ? gewaehlt : ziele[0]?.wert;
  const stelle = useRef<HTMLDivElement>(null);
  const { texte, lage: textlage, hole } = useEintragstexte(fund, stelle);
  const zeilen = useMemo(() => zeilenZu(baum, stand, mitTexten(fund, texte ?? {}), ziel), [baum, stand, fund, texte, ziel]);
  // Vorgewählt ist nur, was eine Lücke füllt; gemerkt wird, was der Nutzer davon abweichend anklickt.
  const [umgestellt, setzeUmgestellt] = useState<Record<string, boolean>>({});
  const an = (z: Fundzeile) => umgestellt[`${ziel} ${z.id}`] ?? (z.vorgewaehlt || !z.bisher);
  const [arbeitet, setzeArbeitet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const bezug = personZu(baum, stand, fund.zu ?? fund.person!).person;

  const merke = async (art: Entscheidung["art"], personId?: string) => {
    await onAendere((s) => entscheide(s, fund.id, { art, zeit: new Date().toISOString(), ...(personId && { personId }) }));
  };
  const tu = async (arbeit: () => Promise<void>) => {
    setzeArbeitet(true);
    setzeFehler("");
    try {
      await arbeit();
    } catch {
      setzeFehler("Google Drive ist gerade nicht erreichbar. Es hat sich nichts geändert, bitte versuche es noch einmal.");
    }
    setzeArbeitet(false);
  };
  const uebernimm = () => {
    if (!ziel) return;
    void tu(async () => {
      // Wer schneller tippt, als der Text aus dem Kirchenbuch lädt, bekommt ihn trotzdem.
      const voll = mitTexten(fund, await hole());
      const wahl = { ziel, zeilen: new Set(zeilenZu(baum, stand, voll, ziel).filter(an).map((z) => z.id)), neueId: neueId("p") };
      try {
        // Zuerst nur probieren, damit nichts als übernommen gilt, was sich nicht eintragen lässt.
        uebernimmFund(baum, stand, voll, wahl, urheber());
      } catch {
        return setzeFehler("Das passt so nicht in den Stammbaum. Bitte wähle bei „Eintragen als“ etwas anderes.");
      }
      const personId = personNach(wahl);
      await merke("uebernommen", personId);
      const wer = fund.rolle ? fundname(fund) : bezug ? kurzName(bezug) : "";
      aendere(`Fund der Recherche zu ${wer} übernommen`, (s, u) => uebernimmFund(s, stand, voll, wahl, u));
    });
  };

  const nichtsNeues = !zeilen.length && (textlage === "keine" || textlage === "da") && !fund.nurHinweis && ziel?.startsWith("da:");
  return (
    <>
      <Skizze fund={fund} stand={stand} />
      {zeilen.length > 0 && (
        <fieldset className="mt-4">
          <legend className="font-semibold">Was eingetragen wird</legend>
          <ul className="divide-y">
            {zeilen.map((z) => (
              <li key={z.id}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 shrink-0 accent-primary"
                    checked={an(z)}
                    onChange={(e) => setzeUmgestellt({ ...umgestellt, [`${ziel} ${z.id}`]: e.target.checked })}
                  />
                  <Zeileninhalt zeile={z} />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      <div ref={stelle}>
        {textlage === "laedt" && <p className="mt-2 text-muted-foreground">Text aus dem Kirchenbuch wird geladen …</p>}
        {textlage === "fehler" && <p className="mt-2">Der Text aus dem Kirchenbuch ist gerade nicht erreichbar.</p>}
        {textlage === "fehlt" && <p className="mt-2">Ein Text aus dem Kirchenbuch liegt nicht mehr in Google Drive und kommt nicht mit.</p>}
      </div>
      {nichtsNeues && <p className="mt-4 font-medium">Das steht schon alles im Stammbaum. Dazu käme nur die Quelle.</p>}
      <Belege fund={fund} />
      {aehnliche.length > 0 && (
        <p className="mt-4 rounded-lg border-2 border-warten-rand bg-warten/50 px-3 py-2">
          Vielleicht schon im Stammbaum:{" "}
          {aehnliche.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ", "}
              <a href={`#/person/${p.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{[kurzName(p), lebensjahre(p)].filter(Boolean).join(", ")}</a>
            </span>
          ))}
          . Dann wähle das bitte bei „Eintragen als“.
        </p>
      )}
      {ziele.length > 1 && (
        <div className="mt-4 grid gap-1.5">
          <label htmlFor={`${id}-ziel`} className="font-semibold">Eintragen als</label>
          <NativeSelect id={`${id}-ziel`} value={ziel} onChange={(e) => setzeGewaehlt(e.target.value)}>
            {ziele.map((z) => <NativeSelectOption key={z.wert} value={z.wert}>{z.name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      )}
      {!ziel && bezug && (
        <p className="mt-4 rounded-lg border-2 border-warten-rand bg-warten/50 px-3 py-2">
          {besetzt ? `Als ${ROLLEN[fund.rolle!].name} steht schon ${kurzName(besetzt)} im Stammbaum.` : "Dafür ist im Stammbaum kein Platz mehr."} Stimmt der Fund, dann ändere das zuerst bei{" "}
          <Link to={`/person/${bezug.id}`} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{kurzName(bezug)}</Link>.
        </p>
      )}
      <div data-entscheiden="" className={cn("mt-5 flex flex-wrap gap-3", fest && "sticky -bottom-6 z-10 -mx-6 border-t bg-background px-6 py-3 [@media(height<30rem)]:static")}>
        <Button size="lg" disabled={arbeitet || !ziel} aria-describedby={fund.nurHinweis ? `${id}-hinweis` : undefined} onClick={uebernimm}>
          <Check aria-hidden="true" />{fund.nurHinweis ? "Link merken" : "Übernehmen"}
        </Button>
        {!zurueckgestellt && <Button size="lg" variant="outline" disabled={arbeitet} onClick={() => void tu(() => merke("spaeter"))}><Clock aria-hidden="true" />Später</Button>}
        <Button size="lg" variant="outline" disabled={arbeitet} onClick={() => void tu(() => merke("verworfen"))}><X aria-hidden="true" />Verwerfen</Button>
      </div>
      {fund.nurHinweis && <p id={`${id}-hinweis`} className="mt-2 text-muted-foreground">Der Link kommt in die vertrauliche Notiz. Was dort stimmt, trägst du selbst ein.</p>}
      <p role="alert" className={fehler ? "mt-3 font-medium text-destructive" : undefined}>{fehler}</p>
    </>
  );
}

function Zeileninhalt({ zeile: { titel, neu, bisher, haengtAn, vorgewaehlt } }: { zeile: Fundzeile }) {
  return (
    <span className="min-w-0 leading-snug">
      <span className="block text-muted-foreground">{titel}</span>
      <span className={cn("block whitespace-pre-line wrap-break-word", !vorgewaehlt && "font-semibold")}>{neu}</span>
      {bisher && <span className="block wrap-break-word">{haengtAn ? "Wird an die vorhandene Geschichte angehängt." : `Bisher: ${bisher}`}</span>}
    </span>
  );
}

function Angabenliste({ zeilen }: { zeilen: Fundzeile[] }) {
  if (!zeilen.length) return null;
  return <ul className="mt-4 grid gap-2">{zeilen.map((z) => <li key={z.id}><Zeileninhalt zeile={z} /></li>)}</ul>;
}

/** Was dafür und dagegen spricht und woher es kommt. */
function Belege({ fund: { passt, abweichend, anmerkung, quellen } }: { fund: Fund }) {
  return (
    <div className="mt-4 grid gap-4">
      {passt.length > 0 && <Punkte titel="Das passt" symbol={<Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" />} saetze={passt} />}
      {abweichend.length > 0 && <Punkte titel="Das weicht ab" symbol={<X aria-hidden="true" className="mt-1 size-5 shrink-0 text-destructive" />} saetze={abweichend} />}
      {anmerkung && <p className="whitespace-pre-line wrap-break-word">{anmerkung}</p>}
      <div>
        <p className="font-semibold">{quellen.length === 1 ? "Quelle" : "Quellen"}</p>
        <ul className="grid gap-1">{quellen.map((q, i) => <Beleg key={i} quelle={q} />)}</ul>
      </div>
    </div>
  );
}

function Punkte({ titel, symbol, saetze }: { titel: string; symbol: ReactNode; saetze: string[] }) {
  return (
    <div>
      <p className="font-semibold">{titel}</p>
      <ul className="mt-1 grid gap-1">{saetze.map((s, i) => <li key={i} className="flex gap-2 leading-snug wrap-break-word">{symbol}<span className="min-w-0">{s}</span></li>)}</ul>
    </div>
  );
}

function Beleg({ quelle: { titel, link, text, eintrag } }: { quelle: Quelle }) {
  return (
    <li className="min-w-0 wrap-break-word">
      {link ? (
        <a href={link} target="_blank" rel="noreferrer" aria-label={`${titel}, neues Fenster`} className="inline-flex min-h-11 max-w-full items-center gap-2 leading-snug font-medium text-primary underline underline-offset-4">
          <ExternalLink aria-hidden="true" className="size-5 shrink-0" /><span className="min-w-0">{titel}</span>
        </a>
      ) : <p>{titel}</p>}
      {text && <p className="border-l-4 pl-3 whitespace-pre-line italic">{text}</p>}
      {eintrag && <Kirchenbuchbild key={eintrag} schluessel={eintrag} titel={titel} link={link} />}
    </li>
  );
}

/** Kleiner Ausschnitt: wo die Person im Stammbaum stünde. */
function Skizze({ fund, stand }: { fund: Fund; stand: Fundstand }) {
  const { baum } = useStand();
  const bild = skizze(baum, stand, fund);
  if (!bild) return null;
  return (
    <figure className="mt-4 rounded-lg bg-baumflaeche p-3">
      <figcaption className="sr-only">So stünde es im Stammbaum</figcaption>
      <Reihe kaestchen={bild.oben} />
      {bild.unten.length > 0 && (
        <>
          <span aria-hidden="true" className="mx-auto block h-5 w-0.5 bg-baumlinie" />
          <Reihe kaestchen={bild.unten} />
        </>
      )}
    </figure>
  );
}

function Reihe({ kaestchen }: { kaestchen: Kaestchen[] }) {
  return (
    <ul className="flex items-stretch justify-center gap-3">
      {kaestchen.map((k, i) => (
        <li
          key={i}
          className={cn(
            "min-w-0 max-w-64 flex-1 border-2 px-3 py-2 text-center leading-snug wrap-break-word hyphens-auto",
            k.geschlecht === "w" ? "rounded-3xl" : "rounded-lg",
            k.art === "leer" ? "border-dashed border-baumlinie bg-card text-muted-foreground" : geschlechtsfarbe(k.geschlecht),
            k.art === "fund" && "border-dashed",
            k.art === "neu" && "ring-4 ring-primary",
          )}
        >
          {k.art === "neu" && <span className="block font-semibold text-primary">Neu</span>}
          {k.art === "fund" && <span className="block">Auch gefunden</span>}
          <span className={cn("block", k.art !== "leer" && "font-serif font-semibold")}>{k.name}</span>
          {k.jahre && k.jahre !== "Daten unbekannt" && <span className="block">{k.jahre}</span>}
        </li>
      ))}
    </ul>
  );
}
