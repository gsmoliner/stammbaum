import { Check, ClipboardPaste, Download, ImageUp, RotateCcw, ScanText, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from "react";
import { Link, useParams } from "react-router";
import { BriefkastenCode } from "@/components/BriefkastenCode";
import { FotoAufnehmen } from "@/components/FotoAufnehmen";
import { Feldliste, Feldnummer, Lesefoto } from "@/components/Lesefoto";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Vorlesen } from "@/components/Vorlesen";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hatMaus } from "@/lib/anzeige";
import { speichereDatei, tagesstempel } from "@/lib/ausgabe";
import { verkleinere } from "@/lib/bild";
import { BriefkastenFehler } from "@/lib/briefkasten";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { FELDZEILE, zeichneLesebild } from "@/lib/lesebild";
import { LesenFehler } from "@/lib/lesen";
import { cn } from "@/lib/utils";
import { kurzName, lebtVielleicht, vollerName } from "@/model/abfragen";
import { lesungsbildId } from "@/model/dokumente";
import { aendereFoto, fuegeFotosHinzu } from "@/model/fotos";
import { pruefeLink } from "@/model/kirchenbuch";
import { feldZu, type Leseauftrag } from "@/model/lesung";
import { beauftrage, bestaetige, punkteVon } from "@/model/lesungspunkte";
import type { Person } from "@/model/typen";
import { useStand, type DriveZugang } from "@/stand/kontext";

/** Kleine Schrift muss lesbar bleiben, wie bei den Dokumenten. */
const LAENGSTE_SEITE = 2400;
const KASTEN = "mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:mt-4 kompakt:p-4";

const istCodefehler = (e: unknown) => (e instanceof LesenFehler || e instanceof BriefkastenFehler) && e.grund === "code";
const TEXTE: Partial<Record<LesenFehler["grund"], string>> = {
  fehlt: "Das Entziffern ist hier noch nicht eingerichtet. Bitte versuche es später noch einmal.",
  gross: "Das Bild ist zu groß. Bitte schneide es auf den einen Eintrag zu.",
  voll: "Es warten schon viele Einträge. Bitte versuche es wieder, sobald die ersten gelesen sind.",
};
const fehlertext = (e: unknown) => (e instanceof LesenFehler && TEXTE[e.grund]) || "Das hat nicht geklappt. Bitte prüfe die Internetverbindung und versuche es noch einmal.";

/** Ein Foto aus dem Kirchenbuch abgeben und später die Antwort Punkt für Punkt bestätigen. */
export function EintragVorlesen() {
  const { id = "" } = useParams();
  const { baum, drive, beispiel } = useStand();
  const person = baum.personen[id];
  if (!person) return <NichtGefunden />;
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  const grund =
    beispiel ? "Im Beispiel lässt sich nichts entziffern."
    : drive?.geteiltVon ? "Entziffern lassen kann nur, wem der Stammbaum gehört."
    : lebtVielleicht(person) ? "Das geht nur bei Verstorbenen."
    : !verbunden ? "Dafür muss der Stammbaum mit Google verbunden sein."
    : "";
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold wrap-break-word sm:text-4xl">Handschrift entziffern lassen</h1>
      <p className="mt-2 text-lg">Zu <Link to={`/person/${id}`} className="font-medium text-primary underline underline-offset-4">{vollerName(person)}</Link></p>
      {drive && !grund ? (
        <Bereich key={id} person={person} drive={drive} />
      ) : (
        <div className={KASTEN}>
          <p>{grund}</p>
          {drive && !drive.geteiltVon && !verbunden && <Button className="mt-4" onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>Mit Google verbinden</Button>}
        </div>
      )}
    </div>
  );
}

function Bereich({ person, drive }: { person: Person; drive: DriveZugang }) {
  const { lesen, ergaenzungen } = drive;
  const [lage, setzeLage] = useState<"laedt" | "bereit" | "code" | "fehler">("laedt");
  const [fehler, setzeFehler] = useState("");
  const [weiterer, setzeWeiterer] = useState(false);

  // Nur einmal laden; `lesen` ist bei jeder Änderung am Stammbaum ein neues Objekt.
  const [anfang] = useState(lesen);
  const lade = useCallback(async () => {
    try {
      setzeLage((await anfang.lade()) ? "bereit" : "code");
    } catch (e) {
      setzeFehler(fehlertext(e));
      setzeLage(istCodefehler(e) ? "code" : "fehler");
    }
  }, [anfang]);
  useEffect(() => {
    // Erst nach dem Einhängen, damit die Anzeige nicht doppelt aufgebaut wird.
    const uhr = setTimeout(() => void lade());
    return () => clearTimeout(uhr);
  }, [lade]);

  if (lage === "laedt") return <p role="status" className="mt-8 text-muted-foreground">Wird geladen …</p>;
  if (lage === "fehler") {
    return (
      <div className={KASTEN}>
        <p role="alert">{fehler}</p>
        <Button variant="outline" className="mt-4" onClick={() => { setzeLage("laedt"); void lade(); }}>Noch einmal versuchen</Button>
      </div>
    );
  }
  if (lage === "code") {
    return <BriefkastenCode text="Das Bild geht verschlüsselt über den Briefkasten. Dafür fragt die App einmal nach dem Code und danach nicht mehr." onCode={async (code) => { await ergaenzungen.verbinde(code); await lade(); }} />;
  }

  const eigene = lesen.auftraege.filter((a) => a.auftrag.personId === person.id);
  const gelesene = eigene.filter((a) => a.lesung);
  const wartende = eigene.filter((a) => !a.lesung);
  return (
    <>
      {gelesene.map((a) => <Antwort key={a.id} person={person} auftrag={a} lesen={lesen} />)}
      {wartende.map((a) => <Wartet key={a.id} auftrag={a} lesen={lesen} />)}
      {!eigene.length || weiterer ? (
        <Abgeben person={person} lesen={lesen} onFertig={() => setzeWeiterer(false)} />
      ) : (
        <Button variant="outline" size="lg" className="mt-6 border-input bg-card" onClick={() => setzeWeiterer(true)}><ScanText aria-hidden="true" />Noch einen Eintrag entziffern lassen</Button>
      )}
    </>
  );
}

function Abgeben({ person, lesen, onFertig }: { person: Person; lesen: DriveZugang["lesen"]; onFertig: () => void }) {
  const { baum } = useStand();
  const id = useId();
  const [bild, setzeBild] = useState<{ blob: Blob; adresse: string }>();
  const [link, setzeLink] = useState("");
  const [arbeitet, setzeArbeitet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  useEffect(() => () => void (bild && URL.revokeObjectURL(bild.adresse)), [bild]);

  const nimm = useCallback(async (datei: Blob) => {
    setzeFehler("");
    try {
      const blob = await verkleinere(datei, LAENGSTE_SEITE);
      setzeBild({ blob, adresse: URL.createObjectURL(blob) });
    } catch {
      setzeFehler("Das ist kein Bild, das die App lesen kann.");
    }
  }, []);
  const ausDateien = useCallback((dateien: FileList | undefined | null) => {
    const datei = [...(dateien ?? [])].find((d) => d.type.startsWith("image/"));
    if (datei) void nimm(datei);
    return !!datei;
  }, [nimm]);

  // Strg + V irgendwo auf der Seite, auch ohne vorher etwas anzuklicken.
  useEffect(() => {
    const fuegeEin = (e: ClipboardEvent) => {
      if (ausDateien(e.clipboardData?.files)) e.preventDefault();
    };
    document.addEventListener("paste", fuegeEin);
    return () => document.removeEventListener("paste", fuegeEin);
  }, [ausDateien]);

  const ausZwischenablage = async () => {
    try {
      for (const teil of await navigator.clipboard.read()) {
        const art = teil.types.find((t) => t.startsWith("image/"));
        if (art) return await nimm(await teil.getType(art));
      }
      setzeFehler("Es ist gerade kein Bild kopiert. Kopiere zuerst den Ausschnitt mit dem Eintrag.");
    } catch {
      setzeFehler("Der Browser erlaubt das Einfügen hier nicht. Drücke stattdessen Strg + V oder wähle das Foto aus.");
    }
  };
  const schicke = async (): Promise<boolean> => {
    const adresse = link.trim() ? pruefeLink(link) : undefined;
    if (link.trim() && !adresse) {
      setzeFehler("Der Link sieht nicht wie eine Internetadresse aus. Du kannst das Feld auch leer lassen.");
      return false;
    }
    setzeArbeitet(true);
    setzeFehler("");
    try {
      await lesen.gib(beauftrage(baum, person, adresse), bild!.blob);
      onFertig();
      return true;
    } catch (e) {
      setzeFehler(istCodefehler(e) ? "Der Code des Briefkastens hat sich geändert. Bitte lade die Seite neu." : fehlertext(e));
      setzeArbeitet(false);
      return false;
    }
  };
  const { frage } = useVerlassensfrage(!!bild, "Das Foto ist noch nicht verschickt.", arbeitet ? undefined : { wort: "Entziffern lassen", tu: schicke });

  return (
    <section
      aria-label="Foto abgeben"
      className={KASTEN}
      onDragOver={(e: DragEvent) => e.preventDefault()}
      onDrop={(e: DragEvent) => { e.preventDefault(); ausDateien(e.dataTransfer.files); }}
    >
      {frage}
      {bild ? (
        <>
          <h2 className="text-2xl font-semibold">Ist der Eintrag gut zu sehen?</h2>
          <img src={bild.adresse} alt="Foto des Eintrags" className="mt-4 max-h-[55dvh] w-full rounded-lg bg-muted object-contain" />
          <div className="mt-5 grid max-w-2xl gap-1.5">
            <Label htmlFor={`${id}-link`} className="text-base">Link zur Seite im Kirchenbuch (freiwillig)</Label>
            <Input id={`${id}-link`} type="url" inputMode="url" autoComplete="off" value={link} onChange={(e) => setzeLink(e.target.value)} />
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button size="lg" disabled={arbeitet} onClick={() => void schicke()}><ScanText aria-hidden="true" />{arbeitet ? "Wird verschickt …" : "Entziffern lassen"}</Button>
            <Button size="lg" variant="outline" disabled={arbeitet} onClick={() => setzeBild(undefined)}><RotateCcw aria-hidden="true" />Anderes Foto</Button>
          </div>
          <p className="mt-3 text-muted-foreground">Bild, Link und die wichtigsten Angaben zu {kurzName(person)} gehen verschlüsselt an den Briefkasten. Gelesen wird der Eintrag von der KI Claude, mittags und abends.</p>
        </>
      ) : (
        <>
          <h2 className="text-2xl font-semibold">Foto vom Eintrag einfügen</h2>
          <p className="mt-2">Am besten nur der eine Eintrag, groß und ganz im Bild.</p>
          {hatMaus() && <p className="mt-2">Am Computer: <strong>{/Mac/.test(navigator.userAgent) ? "Ctrl + Umschalt + Befehl + 4" : "Windows-Taste + Umschalt + S"}</strong> drücken, den Eintrag mit der Maus einrahmen, dann hier auf „Einfügen“ klicken.</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            {!!navigator.clipboard?.read && <Button size="lg" onClick={() => void ausZwischenablage()}><ClipboardPaste aria-hidden="true" />Einfügen</Button>}
            <Button asChild size="lg" variant="outline" className="border-input bg-card has-focus-visible:ring-[3px] has-focus-visible:ring-ring">
              <label htmlFor={`${id}-datei`} className="cursor-pointer">
                <ImageUp aria-hidden="true" />
                Foto auswählen
                <input id={`${id}-datei`} type="file" accept="image/*" className="sr-only" onClick={(e) => (e.currentTarget.value = "")} onChange={(e) => ausDateien(e.target.files)} />
              </label>
            </Button>
            <FotoAufnehmen onDatei={(d) => void nimm(d)} />
          </div>
        </>
      )}
      <p role="alert" className={fehler ? "mt-3 font-medium text-destructive" : undefined}>{fehler}</p>
    </section>
  );
}

/** Lädt das Bild aus dem Briefkasten; fehlt es, bleibt der Text trotzdem lesbar. */
function useLesebild(id: string, lesen: DriveZugang["lesen"]): { blob: Blob; adresse: string } | undefined {
  const [bild, setzeBild] = useState<{ blob: Blob; adresse: string }>();
  const hole = useRef(lesen.bild);
  useEffect(() => {
    let weg = false;
    let neu: string | undefined;
    hole.current(id).then((blob) => {
      if (weg) return;
      neu = URL.createObjectURL(blob);
      setzeBild({ blob, adresse: neu });
    }, () => {});
    return () => {
      weg = true;
      if (neu) URL.revokeObjectURL(neu);
    };
  }, [id]);
  return bild;
}

/** Löscht Bild und Text im Briefkasten. */
function useEntfernen(id: string, lesen: DriveZugang["lesen"]) {
  const [arbeitet, setzeArbeitet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const entferne = async () => {
    setzeArbeitet(true);
    setzeFehler("");
    try {
      await lesen.entferne(id);
      vergissNein(id);
    } catch (e) {
      setzeFehler(fehlertext(e));
      setzeArbeitet(false);
    }
  };
  return { arbeitet, fehler, entferne: () => void entferne() };
}

function Wartet({ auftrag: { id, auftrag }, lesen }: { auftrag: Leseauftrag; lesen: DriveZugang["lesen"] }) {
  const bild = useLesebild(id, lesen);
  const { arbeitet, fehler, entferne } = useEntfernen(id, lesen);
  const [frage, setzeFrage] = useState(false);
  return (
    <section aria-label="Wird gelesen" className={KASTEN}>
      <h2 className="text-2xl font-semibold">Dein Eintrag wird gelesen</h2>
      <p role="status" className="mt-2 text-lg">Das dauert meist einen halben Tag. Du brauchst nicht zu warten: Auf der Startseite steht dann „Dein Eintrag ist gelesen“.</p>
      <p className="mt-1 text-muted-foreground">Abgegeben am {new Date(auftrag.zeit).toLocaleString("de-AT", { dateStyle: "long", timeStyle: "short" })}</p>
      {bild && <img src={bild.adresse} alt="Foto des Eintrags" className="mt-4 max-h-[40dvh] rounded-lg bg-muted object-contain" />}
      <Button variant="outline" className="mt-4" disabled={arbeitet} onClick={() => setzeFrage(true)}>Doch nicht entziffern</Button>
      <p role="alert" className={fehler ? "mt-3 font-medium text-destructive" : undefined}>{fehler}</p>
      <AlertDialog open={frage} onOpenChange={setzeFrage}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Doch nicht entziffern?</AlertDialogTitle>
            <AlertDialogDescription>Das abgegebene Foto wird gelöscht und nicht mehr gelesen.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={entferne}>Foto löschen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

// „Stimmt“ steht danach im Stammbaum, nur „Stimmt nicht“ muss sich das Gerät merken.
const NEIN = "lesung-nein:";
const liesNein = (id: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(NEIN + id) ?? "[]") as string[];
  } catch {
    return [];
  }
};
const merkeNein = (id: string, liste: string[]) => {
  try {
    localStorage.setItem(NEIN + id, JSON.stringify(liste));
  } catch {
    // Voller Speicher: Dann fragt die App beim nächsten Öffnen eben noch einmal.
  }
};
const vergissNein = (id: string) => localStorage.removeItem(NEIN + id);

const BILDFEHLER = {
  "": "",
  ablegen: "Das Bild ließ sich nicht ablegen. Bitte versuche es noch einmal; deine bestätigten Angaben sind schon eingetragen.",
  speichern: "Das Bild ließ sich nicht erstellen. Bitte prüfe die Internetverbindung und versuche es noch einmal.",
};
const dateiname = (person: Person) => `Kirchenbuch ${kurzName(person).replace(/[\\/:*?"<>|]/g, "")} ${tagesstempel()}.jpg`;

function Antwort({ person, auftrag, lesen }: { person: Person; auftrag: Leseauftrag; lesen: DriveZugang["lesen"] }) {
  const { baum, aendere, fotos } = useStand();
  const bild = useLesebild(auftrag.id, lesen);
  const [auswahl, setzeAuswahl] = useState<number>();
  const [zeichnet, setzeZeichnet] = useState(false);
  const [bildfehler, setzeBildfehler] = useState<"" | "ablegen" | "speichern">("");
  const [frage, setzeFrage] = useState(false);
  const { arbeitet, fehler, entferne } = useEntfernen(auftrag.id, lesen);
  const [nein, setzeNein] = useState(() => liesNein(auftrag.id));
  const jetzt = punkteVon(baum, person, auftrag);
  // Was beim Öffnen offen war, bleibt stehen, auch wenn es inzwischen eingetragen ist.
  const [anfangs] = useState(jetzt.punkte);
  const alle = [...anfangs, ...jetzt.punkte.filter((p) => !anfangs.some((a) => a.id === p.id))];
  const lesung = auftrag.lesung!;

  const lageVon = (punktId: string) => (nein.includes(punktId) ? "nein" : jetzt.punkte.some((p) => p.id === punktId) ? "offen" : "ja");
  const sageNein = (punktId: string, an: boolean) => {
    const neu = an ? [...nein, punktId] : nein.filter((x) => x !== punktId);
    merkeNein(auftrag.id, neu);
    setzeNein(neu);
  };
  const offen = alle.filter((p) => lageVon(p.id) === "offen").length;
  const felder = lesung.felder ?? [];
  const waehle = (stelle: number | undefined) => setzeAuswahl((alt) => (alt === stelle ? undefined : stelle));

  const zeichne = async () =>
    zeichneLesebild(bild?.blob ?? (await lesen.bild(auftrag.id)), lesung, {
      name: vollerName(person),
      link: auftrag.auftrag.link,
      durchgesehen: !offen,
      falsch: alle.filter((p) => lageVon(p.id) === "nein").map(({ id, titel, neu }) => ({ id, titel, neu })),
    });
  const speichereBild = async () => {
    setzeZeichnet(true);
    setzeBildfehler("");
    try {
      speichereDatei(await zeichne(), dateiname(person));
    } catch {
      setzeBildfehler("speichern");
    }
    setzeZeichnet(false);
  };
  /** Erst wenn das Bild sicher in diesem Browser liegt, wird im Briefkasten gelöscht. */
  const schliesseAb = async () => {
    const id = lesungsbildId(auftrag.id);
    // Nach einem Netzfehler beim Löschen liegt es schon bei der Person.
    if (!baum.medien[id]) {
      setzeZeichnet(true);
      setzeBildfehler("");
      try {
        const daten = await zeichne();
        const name = dateiname(person);
        await fotos.lege([{ id, klein: await verkleinere(daten, LAENGSTE_SEITE), offen: true, original: { daten, name } }]);
        const dokument = { art: "urkunde", format: "bild", groesse: daten.size } as const;
        aendere("Bild vom Eintrag unter „Dokumente“ abgelegt", (stand, wer) =>
          aendereFoto(fuegeFotosHinzu(stand, [{ id, dateiname: name, personId: person.id, dokument }], wer), id, { titel: lesung.titel ?? "Eintrag im Kirchenbuch", personIds: [person.id], hauptfotoVon: [] }, wer));
      } catch {
        setzeBildfehler("ablegen");
        return;
      } finally {
        setzeZeichnet(false);
      }
    }
    entferne();
  };

  if (!lesung.lesbar) {
    return (
      <section aria-label="Nicht lesbar" className={KASTEN}>
        <h2 className="text-2xl font-semibold">Der Eintrag war nicht zu lesen</h2>
        <p className="mt-2 text-lg whitespace-pre-line">{lesung.hinweis}</p>
        <div className="mt-4 max-w-xl">{bild && <Lesefoto adresse={bild.adresse} felder={[]} onAuswahl={waehle} />}</div>
        <Button size="lg" className="mt-4" disabled={arbeitet} onClick={entferne}><RotateCcw aria-hidden="true" />Neues Foto abgeben</Button>
        <p role="alert" className={fehler ? "mt-3 font-medium text-destructive" : undefined}>{fehler}</p>
      </section>
    );
  }
  return (
    <section aria-label="Gelesener Eintrag" className={KASTEN}>
      <h2 className="text-2xl font-semibold wrap-break-word">{lesung.titel ?? "Dein Eintrag ist gelesen"}</h2>
      <div className="mt-4 grid items-start gap-6 lg:grid-cols-2">
        {bild && (
          // Bleibt beim Durchgehen stehen, sonst müsste man zum Vergleichen hin und her rollen.
          <Lesefoto
            adresse={bild.adresse}
            felder={felder}
            auswahl={auswahl}
            onAuswahl={waehle}
            className="sticky top-(--kopfzeile) z-10 rounded-b-lg bg-card pb-2 max-lg:-mx-3 max-lg:px-3 lg:top-[calc(var(--wegleiste)+1rem)] max-lg:[@media(height<40rem)]:static"
          />
        )}
        {/* Mit der Tastatur Angesprungenes darf nicht unter dem stehenden Foto landen. */}
        <div className="min-w-0 max-lg:[&_button]:scroll-mt-[calc(35dvh+13rem)] max-lg:[&_button]:scroll-mb-28">
          <div className="font-serif text-[1.35rem] leading-[1.7] whitespace-pre-line wrap-break-word">
            <Vorlesen text={lesung.text!} />
            <p>{lesung.text}</p>
          </div>
          {lesung.hinweis && <p className="mt-4 rounded-lg border-2 border-warten-rand bg-warten/50 px-3 py-2 whitespace-pre-line">{lesung.hinweis}</p>}
          {lesung.abschrift && (
            <details className="mt-3">
              <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring">Buchstabe für Buchstabe</summary>
              <p className="font-serif text-lg leading-relaxed whitespace-pre-line wrap-break-word">{lesung.abschrift}</p>
            </details>
          )}
          {felder.length > 0 && (
            <>
              <h3 className="mt-6 font-serif text-2xl font-semibold">Was wo steht</h3>
              <p className="mt-1">Tippe auf eine Zeile, dann zeigt das Bild die Stelle.</p>
              <Feldliste felder={felder} auswahl={auswahl} onAuswahl={waehle} />
            </>
          )}

          <h3 className="mt-8 font-serif text-2xl font-semibold">{alle.length ? "Stimmt das?" : "Nichts Neues für den Stammbaum"}</h3>
          {alle.length > 0 && <p className="mt-1">Vergleiche mit dem Bild, die KI kann sich verlesen. Eingetragen wird nur, was du bestätigst.</p>}
          <ul className="mt-2 divide-y">
            {alle.map((p) => {
              const lage = lageVon(p.id);
              const stelle = feldZu(felder, p.id);
              const angabe = (
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block text-muted-foreground">{p.titel}</span>
                  <span className="block text-xl font-semibold whitespace-pre-line wrap-break-word">{p.neu}</span>
                </span>
              );
              return (
                <li key={p.id} aria-label={p.titel} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
                  <div className="min-w-[min(15rem,100%)] flex-1 leading-snug">
                    {stelle === undefined ? angabe : (
                      <button type="button" aria-pressed={auswahl === stelle} onClick={() => waehle(stelle)} className={cn(FELDZEILE, "-mx-2 w-[calc(100%+1rem)]", auswahl === stelle && "bg-accent")}>
                        <Feldnummer stelle={stelle} art={felder[stelle]!.art} />
                        {angabe}
                        <span className="sr-only">Im Bild zeigen</span>
                      </button>
                    )}
                    {p.unsicher && lage === "offen" && <p className="font-medium">Schwer zu lesen, bitte genau vergleichen.</p>}
                    {p.bisher && lage === "offen" && <p>Im Stammbaum steht jetzt: {p.bisher}. „Stimmt“ ersetzt das.</p>}
                  </div>
                  {lage === "offen" ? (
                    <div className="flex flex-wrap gap-3 max-sm:w-full max-sm:*:flex-1">
                      <Button size="lg" aria-label={`${p.titel}: Stimmt`} onClick={() => aendere(`${p.titel} aus dem Kirchenbuch eingetragen`, (s, wer) => bestaetige(s, person.id, auftrag, p.id, wer))}><Check aria-hidden="true" />Stimmt</Button>
                      <Button size="lg" variant="outline" aria-label={`${p.titel}: Stimmt nicht`} onClick={() => sageNein(p.id, true)}><X aria-hidden="true" />Stimmt nicht</Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <p className={cn("flex items-center gap-2 font-medium", lage === "ja" && "text-primary")}>{lage === "ja" ? <><Check aria-hidden="true" className="size-5" />Eingetragen</> : "Nicht eingetragen"}</p>
                      {lage === "nein" && <Button variant="outline" aria-label={`${p.titel}: Noch einmal fragen`} onClick={() => sageNein(p.id, false)}>Noch einmal fragen</Button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {jetzt.hinweise.length > 0 && (
            <div className="mt-4">
              <p className="font-semibold">Steht auch im Eintrag</p>
              <ul className="mt-1 grid gap-2">{jetzt.hinweise.map((h) => <li key={h} className="leading-snug wrap-break-word">{h}</li>)}</ul>
            </div>
          )}
          <div className="mt-6 border-t pt-5">
            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant={offen ? "outline" : "default"} disabled={arbeitet || zeichnet} onClick={offen ? () => setzeFrage(true) : () => void schliesseAb()}>{offen ? <Trash2 aria-hidden="true" /> : <Check aria-hidden="true" />}{offen ? "Verwerfen" : "Fertig"}</Button>
              <Button size="lg" variant="outline" disabled={arbeitet || zeichnet} onClick={() => void speichereBild()}><Download aria-hidden="true" />Als Bild speichern</Button>
              {bildfehler === "ablegen" && <Button size="lg" variant="outline" disabled={arbeitet || zeichnet} onClick={entferne}>Ohne Bild abschließen</Button>}
            </div>
            <p className="mt-2 text-muted-foreground">
              {offen ? "Sobald alles entschieden ist, legt „Fertig“ das Bild mit Feldern und Abschrift" : "„Fertig“ legt das Bild mit Feldern und Abschrift"} bei {kurzName(person)} unter „Dokumente“ ab. Gäste sehen es nicht. Ohne „Fertig“ verschwindet der Eintrag nach 30 Tagen.
            </p>
            <p role="alert" className={fehler || bildfehler ? "mt-3 font-medium text-destructive" : undefined}>{fehler || BILDFEHLER[bildfehler]}</p>
          </div>
        </div>
      </div>
      <AlertDialog open={frage} onOpenChange={setzeFrage}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gelesenen Eintrag verwerfen?</AlertDialogTitle>
            <AlertDialogDescription>
              {offen === 1 ? "Eine Angabe ist" : `${offen} Angaben sind`} noch nicht entschieden. Bild und Text werden gelöscht, nichts davon kommt unter „Dokumente“, und zurückholen lässt es sich nicht.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={entferne}>Verwerfen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
