import { Copy, KeyRound, Printer, RefreshCw, Share2, Unlink } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { PersonenSuche } from "@/components/PersonenSuche";
import { QrBild } from "@/components/QrBild";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Familienlink } from "@/drive/familienlink";
import { passwortVorschlag } from "@/lib/passwort";
import { kurzName, lebensjahre, lebtVielleicht } from "@/model/abfragen";
import { hindernisFuerGaeste } from "@/model/dokumente";
import { imZweig } from "@/model/zweig";
import type { Person } from "@/model/typen";
import type { DriveZugang } from "@/stand/kontext";
import { useStand } from "@/stand/kontext";

const KUERZESTES = 8;
const JE_SEITE = 20;
const adresseVon = (link: Familienlink) => `${window.location.origin}${import.meta.env.BASE_URL}#/f/${link.dateiId}`;

/** Stammbaum zum Lesen teilen: Link und QR-Code ohne Google-Anmeldung, mit Passwort und jederzeit abschaltbar. */
export function FamilienLink() {
  const { drive, beispiel, baum } = useStand();
  const { id } = useParams();
  const person = id ? baum.personen[id] : undefined;
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  return (
    <div className="linkblatt mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-14 print:p-0">
      <div className="print:hidden">
        <h1 className="text-3xl font-semibold sm:text-4xl">{id ? `Zweig ${person ? kurzName(person) : "einer gelöschten Person"} teilen` : "Familien-Link"}</h1>
        <p className="mt-2 text-lg">
          {id ? "Zeig nur diesen Teil des Stammbaums: die Person, ihre Partner und alle Nachkommen samt deren Partnern." : "Zeig den Stammbaum der ganzen Familie."} Wer den Link und das Passwort hat, kann ihn ansehen, aber nichts ändern. Ein
          Google-Konto braucht dafür niemand.
        </p>
      </div>
      {drive && verbunden ? (
        <Verwaltung key={id ?? ""} link={drive.familienlink} zweigId={id} />
      ) : (
        <Kasten titel="Zuerst mit Google verbinden">
          <p>{beispiel ? "Das Beispiel lässt sich nicht teilen." : "Der Link liegt verschlüsselt in deinem Google Drive."}</p>
          {drive && <Button className="mt-4" onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>Mit Google verbinden</Button>}
        </Kasten>
      )}
    </div>
  );
}

type Lage = "laedt" | "fremd" | "fehler" | "bereit";

function Verwaltung({ link: zugang, zweigId }: { link: DriveZugang["familienlink"]; zweigId?: string }) {
  const { baum } = useStand();
  const [vorfahren, setzeVorfahren] = useState(false);
  const [lage, setzeLage] = useState<Lage>("laedt");
  const [link, setzeLink] = useState<Familienlink>();
  const [passwort, setzePasswort] = useState(passwortVorschlag);
  const [geschichten, setzeGeschichten] = useState<ReadonlySet<string>>(new Set());
  const [wartet, setzeWartet] = useState(false);
  const [meldung, setzeMeldung] = useState("");
  const [abschalten, setzeAbschalten] = useState(false);

  // Nur einmal laden; `zugang` ist bei jeder Änderung am Stammbaum ein neues Objekt.
  const [anfang] = useState(zugang);
  useEffect(() => {
    void (async () => {
      try {
        if (!(await anfang.darf())) return setzeLage("fremd");
        const da = await anfang.lade(zweigId);
        if (da) {
          setzeLink(da);
          setzePasswort(da.passwort);
          setzeGeschichten(new Set(da.geschichten));
          setzeVorfahren(!!da.zweig?.vorfahren);
        }
        setzeLage("bereit");
      } catch {
        setzeLage("fehler");
      }
    })();
  }, [anfang, zweigId]);
  const personen = useMemo(() => {
    if (!zweigId) return Object.values(baum.personen);
    return [...imZweig(baum, { personId: zweigId, vorfahren }).personen].flatMap((id) => baum.personen[id] ?? []);
  }, [baum, zweigId, vorfahren]);

  if (lage === "laedt") return <p role="status" className="mt-8 text-muted-foreground">Wird geladen …</p>;
  if (lage === "fremd") return <Kasten titel="Nur der Eigentümer kann teilen"><p>Dieser Stammbaum liegt in einem anderen Google Drive. Bitte frag dort nach dem Familien-Link.</p></Kasten>;
  if (lage === "fehler") return <Kasten titel="Google Drive ist gerade nicht erreichbar"><p>Bitte öffne diese Seite später noch einmal.</p></Kasten>;

  const kurz = passwort.replace(/[\s-]/g, "").length < KUERZESTES;
  const fehlt = !!zweigId && !(zweigId in baum.personen);
  const zeigtDokumente = new Set(personen.flatMap((p) => p.dokumentIds ?? []));
  const veraendert = !!link && (passwort !== link.passwort || vorfahren !== !!link.zweig?.vorfahren || geschichten.size !== link.geschichten.length || link.geschichten.some((g) => !geschichten.has(g)));
  const tu = async (arbeit: () => Promise<string>) => {
    setzeWartet(true);
    setzeMeldung("");
    try {
      setzeMeldung(await arbeit());
    } catch {
      setzeMeldung("Das hat nicht geklappt. Bitte prüfe die Internetverbindung und versuche es noch einmal.");
    }
    setzeWartet(false);
  };
  const speichere = () =>
    tu(async () => {
      const zweig = zweigId ? { personId: zweigId, ...(vorfahren && { vorfahren }) } : undefined;
      const da = new Set(personen.map((p) => p.id));
      const frei = [...geschichten].filter((id) => da.has(id));
      setzeLink(await zugang.speichere({ passwort: passwort.trim(), geschichten: frei, zweig }));
      setzeGeschichten(new Set(frei));
      setzePasswort(passwort.trim());
      return link ? "Der Link zeigt jetzt den neuesten Stand." : "Der Link ist fertig.";
    });

  return (
    <>
      {link && !fehlt && <Teilen link={link} titel={zweigId ? `Zweig ${kurzName(baum.personen[zweigId]!)}` : baum.meta.titel} />}
      <div className="print:hidden">
        {fehlt ? (
          <Kasten titel="Diese Person gibt es nicht mehr">
            <p>{link ? "Der Link zeigt noch den letzten Stand. Du kannst ihn hier abschalten." : "Dazu gibt es auch keinen Link."}</p>
          </Kasten>
        ) : (<>
        {!zweigId && <Zweige alle={zugang.alle} />}
        {zweigId && (
          <Kasten titel="Wer gezeigt wird">
            <div className="flex min-h-11 items-center gap-3">
              <Switch id="mit-vorfahren" checked={vorfahren} onCheckedChange={setzeVorfahren} />
              <Label htmlFor="mit-vorfahren" className="flex min-h-11 items-center text-base">Auch Eltern, Großeltern und weiter zurück</Label>
            </div>
            <p>Der Link zeigt {personen.length === 1 ? "1 Person" : `${personen.length} Personen`}. Geschwister und andere Verwandte fehlen darin.</p>
          </Kasten>
        )}
        <Kasten titel="Was der Link zeigt">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Von Lebenden</strong> nur Name, ein Foto und die Verwandtschaft. Derzeit sind das {personen.filter((p) => lebtVielleicht(p)).length} Personen. Ohne Sterbedatum gilt jemand im Zweifel als lebend.</li>
            <li><strong>Von Verstorbenen</strong> Lebensdaten, Orte, Beruf und Fotos. Todesursachen, Telefonnummern und Notizen zu einzelnen Ereignissen fehlen, weil darin Krankheiten stehen können.</li>
            <li><strong>Lebensgeschichten</strong> nur, wenn du sie unten einzeln freigibst.</li>
            <li><strong>Dokumente</strong> nur, wenn du sie auf der Personenkarte einzeln freigibst. Derzeit: {Object.values(baum.medien).filter((m) => m.dokument?.frei && zeigtDokumente.has(m.id) && !hindernisFuerGaeste(baum, m)).length}.</li>
          </ul>
        </Kasten>
        <Geschichten auswahl={personen} frei={geschichten} onFrei={setzeGeschichten} />
        <Kasten titel="Passwort">
          <Label htmlFor="link-passwort" className="text-base">Mindestens {KUERZESTES} Zeichen</Label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Input id="link-passwort" className="min-w-56 flex-1" value={passwort} onChange={(e) => setzePasswort(e.target.value)} autoComplete="off" spellCheck={false} />
            <Button variant="outline" onClick={() => setzePasswort(passwortVorschlag())}><KeyRound aria-hidden="true" />Anderer Vorschlag</Button>
          </div>
          <p className="mt-2 text-muted-foreground">Sag das Passwort am besten persönlich oder am Telefon weiter, getrennt vom Link.</p>
        </Kasten>
        </>)}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!fehlt && <Button size="lg" onClick={() => void speichere()} disabled={wartet || kurz}>
            {link ? <RefreshCw aria-hidden="true" /> : <Share2 aria-hidden="true" />}
            {wartet ? "Bitte warten …" : link ? (veraendert ? "Änderungen übernehmen" : "Jetzt aktualisieren") : "Link erstellen"}
          </Button>}
          {link && <Button size="lg" variant="outline" disabled={wartet} onClick={() => setzeAbschalten(true)}><Unlink aria-hidden="true" />Link abschalten</Button>}
        </div>
        <p role="status" className="mt-3 font-medium">{meldung}</p>
        {link && <p className="text-muted-foreground">Zuletzt aktualisiert am {new Date(link.zeit).toLocaleString("de-AT", { dateStyle: "long", timeStyle: "short" })}. Bei Änderungen am Stammbaum geschieht das höchstens einmal am Tag von selbst.</p>}
      </div>
      <AlertDialog open={abschalten} onOpenChange={setzeAbschalten}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Familien-Link abschalten?</AlertDialogTitle>
            <AlertDialogDescription>Der Link und der QR-Code gelten dann für niemanden mehr. Dein Stammbaum bleibt unverändert. Ein neuer Link bekommt eine neue Adresse.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                void tu(async () => {
                  await zugang.schalteAb(zweigId);
                  setzeLink(undefined);
                  setzePasswort(passwortVorschlag());
                  return "Der Link ist abgeschaltet.";
                })
              }
            >
              Abschalten
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Teilen({ link, titel }: { link: Familienlink; titel: string }) {
  const adresse = adresseVon(link);
  const [kopiert, setzeKopiert] = useState("");
  const kopiere = async () => {
    try {
      await navigator.clipboard.writeText(adresse);
      setzeKopiert("Kopiert.");
    } catch {
      setzeKopiert("Kopieren geht hier nicht. Bitte markiere die Adresse.");
    }
  };
  return (
    <section aria-label="Link weitergeben" className="mt-6 rounded-xl border-2 border-primary bg-card p-5 text-center shadow-sm print:mt-0 print:border-4 print:border-double print:px-10 print:py-16 print:shadow-none">
      <h2 className="text-2xl font-semibold print:text-5xl">{titel}</h2>
      <p className="mx-auto mt-2 max-w-md print:text-xl">Halte die Handykamera auf das Bild und öffne den Link.</p>
      <QrBild text={adresse} className="mx-auto my-4 size-56 rounded-lg print:my-10 print:size-96" />
      <p className="font-mono text-base break-all select-all">{adresse}</p>
      <p className="mt-10 hidden text-xl print:block">Passwort: ______________________________</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">
        <Button onClick={() => void kopiere()}><Copy aria-hidden="true" />Link kopieren</Button>
        {"share" in navigator && (
          <Button variant="outline" onClick={() => void navigator.share({ title: titel, text: `${titel} zum Ansehen. Das Passwort sage ich dir extra.`, url: adresse }).catch(() => {})}>
            <Share2 aria-hidden="true" />Verschicken
          </Button>
        )}
        <Button variant="outline" onClick={() => window.print()}><Printer aria-hidden="true" />Blatt drucken</Button>
      </div>
      <p role="status" className="print:hidden">{kopiert}</p>
    </section>
  );
}

/** Bestehende Zweig-Links und der Weg zu einem neuen. */
function Zweige({ alle }: { alle: DriveZugang["familienlink"]["alle"] }) {
  const { baum } = useStand();
  const navigiere = useNavigate();
  const [ids, setzeIds] = useState<string[]>([]);
  const [laden] = useState(() => alle);
  useEffect(() => {
    // Ohne die Liste geht alles andere weiter; jeder Zweig ist auch über seine Person erreichbar.
    laden().then((links) => setzeIds(links.flatMap((l) => l.zweig?.personId ?? []))).catch(() => {});
  }, [laden]);
  return (
    <Kasten titel="Nur einen Zweig teilen">
      <p className="mb-3">Such eine Person. Ihr eigener Link zeigt nur sie und ihre Nachkommen, mit eigenem Passwort.</p>
      <PersonenSuche onWahl={(p) => void navigiere(`/teilen/${p.id}`)} platzhalter="Zweig ab …" />
      {ids.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold">Schon geteilt</h3>
          <ul>
            {ids.map((id) => (
              <li key={id}>
                <Link to={`/teilen/${id}`} className="flex min-h-11 items-center text-primary underline underline-offset-4">
                  {baum.personen[id] ? kurzName(baum.personen[id]) : "Gelöschte Person"}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Kasten>
  );
}

function Geschichten({ auswahl, frei, onFrei }: { auswahl: Person[]; frei: ReadonlySet<string>; onFrei: (frei: ReadonlySet<string>) => void }) {
  const [suche, setzeSuche] = useState("");
  const [mehr, setzeMehr] = useState(1);
  const personen = useMemo(
    () =>
      auswahl
        .filter((p) => p.notiz && !lebtVielleicht(p))
        .sort((a, b) => a.nachname.localeCompare(b.nachname, "de") || a.vorname.localeCompare(b.vorname, "de")),
    [auswahl],
  );
  const treffer = personen.filter((p) => kurzName(p).toLowerCase().includes(suche.trim().toLowerCase()));
  if (!personen.length) return null;
  const schalte = (id: string, an: boolean) => {
    const neu = new Set(frei);
    if (an) neu.add(id);
    else neu.delete(id);
    onFrei(neu);
  };
  return (
    <Kasten titel="Lebensgeschichten">
      <p>Bitte lies jede Geschichte, bevor du sie freigibst. Sie kann auch etwas über Lebende erzählen. Freigegeben: {personen.filter((p) => frei.has(p.id)).length} von {personen.length}.</p>
      <Label htmlFor="geschichten-suche" className="sr-only">Name suchen</Label>
      <Input id="geschichten-suche" className="mt-3" placeholder="Name suchen …" value={suche} onChange={(e) => { setzeSuche(e.target.value); setzeMehr(1); }} />
      <ul className="mt-2 divide-y">
        {treffer.slice(0, mehr * JE_SEITE).map((p) => (
          <li key={p.id} className="flex items-start gap-3 py-1">
            <details className="min-w-0 flex-1">
              <summary className="min-h-11 cursor-pointer py-2.5 leading-snug outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
                {kurzName(p)} <span className="text-muted-foreground">({lebensjahre(p)})</span>
              </summary>
              <p className="mb-3 font-serif leading-relaxed whitespace-pre-line wrap-break-word">{p.notiz}</p>
            </details>
            <span className="flex min-h-11 items-center">
              <Switch aria-label={`Geschichte von ${kurzName(p)} freigeben`} checked={frei.has(p.id)} onCheckedChange={(an) => schalte(p.id, an)} />
            </span>
          </li>
        ))}
      </ul>
      {treffer.length > mehr * JE_SEITE && <Button variant="outline" className="mt-2" onClick={() => setzeMehr(mehr + 1)}>Weitere anzeigen</Button>}
      {!treffer.length && <p className="mt-2 text-muted-foreground">Niemand gefunden.</p>}
    </Kasten>
  );
}

function Kasten({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="mt-6 rounded-xl border bg-card p-5 shadow-sm">
      <h2 className="mb-3 text-2xl font-semibold">{titel}</h2>
      {children}
    </section>
  );
}
