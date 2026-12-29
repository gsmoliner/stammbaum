import { Copy, KeyRound, Printer, RefreshCw, Share2, Unlink, UserPlus } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { PersonenSuche } from "@/components/PersonenSuche";
import { GeaenderteWahl, Geschichtenwahl } from "@/components/Geschichtenwahl";
import { BriefkastenCode } from "@/components/BriefkastenCode";
import { Kasten } from "@/components/Kasten";
import { Lebendewahl } from "@/components/Lebendewahl";
import { QrBild } from "@/components/QrBild";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { geaenderteGeschichten, type Familienlink } from "@/drive/familienlink";
import { hakeAb } from "@/lib/ersteschritte";
import { cn } from "@/lib/utils";
import { passwortVorschlag } from "@/lib/passwort";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { kurzName, lebtVielleicht } from "@/model/abfragen";
import { stufeFuer, zeigtGeburtstage, type Lebende } from "@/model/auszug";
import type { Mitbauer } from "@/model/mitbau";
import { hindernisFuerGaeste } from "@/model/dokumente";
import { bitteLesen } from "@/model/lesevorsicht";
import { titelVon } from "@/model/titel";
import { ohneVerborgene } from "@/model/verborgen";
import { imZweig } from "@/model/zweig";
import type { DriveZugang } from "@/stand/kontext";
import { useStand } from "@/stand/kontext";

const KUERZESTES = 8;
const ungleich = (a: string[], b: string[]) => a.length !== b.length || a.some((x) => !b.includes(x));
const adresseVon = (link: Familienlink) => `${window.location.origin}${import.meta.env.BASE_URL}#/f/${link.dateiId}`;

/** Stammbaum zum Lesen teilen: Link und QR-Code ohne Google-Anmeldung, mit Passwort und jederzeit abschaltbar. */
export function FamilienLink() {
  const { drive, beispiel, baum } = useStand();
  const { id } = useParams();
  const person = id ? baum.personen[id] : undefined;
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  return (
    <div className="linkblatt mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5 print:p-0">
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
  const { baum: ganzer, drive } = useStand();
  const baum = useMemo(() => ohneVerborgene(ganzer), [ganzer]);
  const verborgene = Object.values(ganzer.personen).filter((p) => p.verborgen).length;
  const [vorfahren, setzeVorfahren] = useState(false);
  const [lage, setzeLage] = useState<Lage>("laedt");
  const [link, setzeLink] = useState<Familienlink>();
  const [passwort, setzePasswort] = useState(passwortVorschlag);
  const [geschichten, setzeGeschichten] = useState<ReadonlySet<string>>(new Set());
  /** Geänderte Geschichten, deren neue Fassung der Link zeigen soll. */
  const [bestaetigt, setzeBestaetigt] = useState<ReadonlySet<string>>(new Set());
  const [stufe, setzeStufe] = useState<Lebende>("name");
  // Bei einem neuen Link ein; ein bestehender ohne diese Angabe bleibt, wie er ist.
  const [geburtstage, setzeGeburtstage] = useState(true);
  const [ausgenommen, setzeAusgenommen] = useState<string[]>([]);
  const [vorschlaege, setzeVorschlaege] = useState(true);
  /** Ob der Briefkasten verbunden ist; `undefined`, solange das nicht bekannt ist. */
  const [briefkasten, setzeBriefkasten] = useState<boolean>();
  const [wartet, setzeWartet] = useState(false);
  const [meldung, setzeMeldung] = useState("");
  const [abschalten, setzeAbschalten] = useState(false);
  // Der Kasten mit dem Link steht ganz oben, gespeichert wird unten: Dort gleich weitergeben lassen.
  const [frisch, setzeFrisch] = useState(false);

  // Nur einmal laden; `zugang` ist bei jeder Änderung am Stammbaum ein neues Objekt.
  const [anfang] = useState(zugang);
  const [ergaenzungen] = useState(drive?.ergaenzungen);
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
          setzeStufe(da.lebende ?? "name");
          setzeGeburtstage(zeigtGeburtstage(da));
          setzeAusgenommen(da.ausgenommen ?? []);
          setzeVorschlaege(da.vorschlaege !== false);
        }
        setzeLage("bereit");
        // Erst danach: Teilen geht auch ohne Briefkasten.
        ergaenzungen?.lade().then((e) => setzeBriefkasten(!!e?.code)).catch(() => {});
      } catch {
        setzeLage("fehler");
      }
    })();
  }, [anfang, ergaenzungen, zweigId]);
  const personen = useMemo(() => {
    if (!zweigId) return Object.values(baum.personen);
    return [...imZweig(baum, { personId: zweigId, vorfahren }).personen].flatMap((id) => baum.personen[id] ?? []);
  }, [baum, zweigId, vorfahren]);
  const lebende = useMemo(() => personen.filter((p) => lebtVielleicht(p)), [personen]);
  const mitGeschichte = useMemo(
    () => personen.filter((p) => p.notiz && (stufeFuer(p, { lebende: stufe, ausgenommen }) ?? "alles") === "alles"),
    [personen, stufe, ausgenommen],
  );
  // Wer selbst alles zeigen lässt, darf auch in den Geschichten anderer vorkommen.
  const vorsicht = useMemo(
    () => bitteLesen(ganzer, mitGeschichte, (p) => !!p.verborgen || (stufeFuer(p, { lebende: stufe, ausgenommen }) ?? "alles") !== "alles"),
    [ganzer, mitGeschichte, stufe, ausgenommen],
  );
  const freie = new Set(mitGeschichte.filter((p) => geschichten.has(p.id)).map((p) => p.id));
  const geaenderteIds = new Set(link ? geaenderteGeschichten(baum, link) : []);
  const geaenderte = mitGeschichte.filter((p) => freie.has(p.id) && geaenderteIds.has(p.id));
  const neueFassung = geaenderte.filter((p) => bestaetigt.has(p.id));

  // Verglichen wird mit dem, was zuletzt gespeichert wurde; was sich nur durch den Stammbaum verschoben hat, zählt nicht.
  const umgestellt = !!link && (passwort.trim() !== link.passwort || vorfahren !== !!link.zweig?.vorfahren || stufe !== (link.lebende ?? "name") || geburtstage !== zeigtGeburtstage(link) || vorschlaege !== (link.vorschlaege !== false) ||
    ungleich(ausgenommen, link.ausgenommen ?? []) || ungleich([...geschichten], link.geschichten) || bestaetigt.size > 0);
  const kurz = passwort.replace(/[\s-]/g, "").length < KUERZESTES;
  const tu = async (arbeit: () => Promise<string>) => {
    setzeWartet(true);
    setzeMeldung("");
    setzeFrisch(false);
    let geklappt = true;
    try {
      setzeMeldung(await arbeit());
    } catch {
      geklappt = false;
      setzeMeldung("Das hat nicht geklappt. Bitte prüfe die Internetverbindung und versuche es noch einmal.");
    }
    setzeWartet(false);
    return geklappt;
  };
  const speichere = () =>
    tu(async () => {
      const zweig = zweigId ? { personId: zweigId, ...(vorfahren && { vorfahren }) } : undefined;
      const frei = [...freie];
      // Ohne neue Freigabe bleibt es bei der bisherigen Fassung. Alles andere gilt so, wie es jetzt dasteht.
      const texte = Object.fromEntries(geaenderte.filter((p) => !bestaetigt.has(p.id)).map((p) => [p.id, link!.texte![p.id]!]));
      setzeLink(await zugang.speichere({ passwort: passwort.trim(), geschichten: frei, texte, zweig, lebende: stufe, ...(geburtstage && { geburtstage }), ausgenommen: ausgenommen.filter((id) => id in baum.personen), ...(!vorschlaege && { vorschlaege }) }));
      setzeGeschichten(new Set(frei));
      setzeAusgenommen(ausgenommen.filter((id) => id in baum.personen));
      setzeBestaetigt(new Set());
      setzePasswort(passwort.trim());
      hakeAb("link");
      setzeFrisch(true);
      return link ? "Der Link zeigt jetzt den neuesten Stand." : "Der Link ist fertig.";
    });
  const { frage } = useVerlassensfrage(umgestellt, "Die Änderungen am Link sind noch nicht übernommen. Er zeigt weiter, was er bisher gezeigt hat.",
    umgestellt && !kurz && !wartet && !(zweigId && !(zweigId in baum.personen)) ? { wort: "Speichern", tu: speichere } : undefined);

  if (lage === "laedt") return <p role="status" className="mt-8 text-muted-foreground">Wird geladen …</p>;
  if (lage === "fremd") return <Kasten titel="Nur der Eigentümer kann teilen"><p>Dieser Stammbaum liegt in einem anderen Google Drive. Bitte frag dort nach dem Familien-Link.</p></Kasten>;
  if (lage === "fehler") return <Kasten titel="Google Drive ist gerade nicht erreichbar"><p>Bitte öffne diese Seite später noch einmal.</p></Kasten>;

  const fehlt = !!zweigId && !(zweigId in baum.personen);
  const versteckt = !!zweigId && !!ganzer.personen[zweigId]?.verborgen;
  const zeigtDokumente = new Set(personen.flatMap((p) => p.dokumentIds ?? []));
  const veraendert = !!link && (passwort !== link.passwort || vorfahren !== !!link.zweig?.vorfahren || stufe !== (link.lebende ?? "name") || geburtstage !== zeigtGeburtstage(link) || vorschlaege !== (link.vorschlaege !== false) ||
    ungleich(ausgenommen, link.ausgenommen ?? []) || ungleich([...freie], link.geschichten) || neueFassung.length > 0);

  const titel = zweigId && !fehlt ? `Zweig ${kurzName(baum.personen[zweigId]!)}` : titelVon(baum);
  return (
    <>
      {frage}
      {link && !fehlt && <Teilen link={link} titel={titel} />}
      <div className="print:hidden">
        {fehlt ? (
          <Kasten titel={versteckt ? "Gäste sehen diese Person nicht" : "Diese Person gibt es nicht mehr"}>
            {versteckt && <p>Du hast sie für Gäste ausgeblendet. Das lässt sich unter „Bearbeiten“ ändern.</p>}
            <p>{link ? "Der Link zeigt noch den letzten Stand. Du kannst ihn hier abschalten." : "Dazu gibt es auch keinen Link."}</p>
          </Kasten>
        ) : (<>
        <GeaenderteWahl personen={geaenderte} bisher={link?.texte ?? {}} vorsicht={vorsicht} frei={bestaetigt} onFrei={setzeBestaetigt} />
        {!zweigId && <Zweige alle={zugang.alle} />}
        {!zweigId && <Mitbauende alle={zugang.alle} />}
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
            <li><strong>Von Lebenden</strong> das, was du unten wählst.</li>
            <li><strong>Von Verstorbenen</strong> Lebensdaten, Orte, Beruf und Fotos. Todesursachen, Telefonnummern und Notizen zu einzelnen Ereignissen fehlen, weil darin Krankheiten stehen können.</li>
            <li><strong>Lebensgeschichten</strong> nur, wenn du sie unten auswählst.</li>
            {verborgene > 0 && <li><strong>Ausgeblendet</strong> {verborgene === 1 ? "ist 1 Person" : `sind ${verborgene} Personen`} im ganzen Stammbaum. Sie {verborgene === 1 ? "fehlt" : "fehlen"} im Link ganz.</li>}
            <li><strong>Dokumente</strong> nur, wenn du sie auf der Personenseite einzeln freigibst. Derzeit: {Object.values(baum.medien).filter((m) => m.dokument?.frei && zeigtDokumente.has(m.id) && !hindernisFuerGaeste(baum, m)).length}.</li>
          </ul>
        </Kasten>
        <Lebendewahl lebende={lebende} stufe={stufe} geburtstage={geburtstage} onWahl={(s, g) => { setzeStufe(s); setzeGeburtstage(g); }} ausgenommen={ausgenommen} onAusgenommen={setzeAusgenommen} />
        <Geschichtenwahl personen={mitGeschichte} vorsicht={vorsicht} frei={freie} onFrei={setzeGeschichten} />
        <Kasten titel="Vorschläge von Gästen">
          <div className="flex min-h-11 items-center gap-3">
            <Switch id="vorschlaege" checked={vorschlaege} onCheckedChange={setzeVorschlaege} />
            <Label htmlFor="vorschlaege" className="flex min-h-11 items-center text-base">Gäste können Ergänzungen vorschlagen</Label>
          </div>
          <p>Im Stammbaum sehen Gäste dann „+“ an den Lücken, und ganz unten auf jeder Personenseite steht „Etwas ergänzen oder berichtigen“, auch für Fotos. Was sie schicken, kommt zu dir unter „Ergänzungen“. In den Stammbaum kommt nur, was du dort übernimmst.</p>
          {link && vorschlaege && briefkasten && !link.schlitz && <p className="mt-2 font-medium">Der Link hat die Zeile noch nicht. Tippe unten auf „{veraendert ? "Änderungen übernehmen" : "Jetzt aktualisieren"}“.</p>}
        </Kasten>
        {vorschlaege && briefkasten === false && ergaenzungen && (
          <BriefkastenCode
            text="Vorschläge kommen verschlüsselt in einem Briefkasten an. Dafür fragt die App einmal nach dem Code und danach nicht mehr. Ohne ihn geht der Link auch, nur ohne Vorschläge."
            onCode={async (code) => { await ergaenzungen.verbinde(code); setzeBriefkasten(true); }}
          />
        )}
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
        {link && frisch && <div className="my-2"><Weitergeben link={link} titel={titel} /></div>}
        {link && <p className="text-muted-foreground">Zuletzt aktualisiert am {new Date(link.zeit).toLocaleString("de-AT", { dateStyle: "long", timeStyle: "short" })}. Nach Änderungen am Stammbaum geschieht das von selbst, etwa 5 Minuten nach der letzten. Was andere ändern, kommt dazu, sobald bei dir die App offen ist. Geänderte Lebensgeschichten zeigt der Link erst, wenn du sie hier neu freigibst.</p>}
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

export function Teilen({ link, titel }: { link: Familienlink; titel: string }) {
  const adresse = adresseVon(link);
  return (
    <section aria-label="Link weitergeben" className="mt-6 rounded-xl border-2 border-primary bg-card p-5 text-center shadow-sm print:mt-0 print:border-4 print:border-double print:px-10 print:py-16 print:shadow-none">
      <h2 className="text-2xl font-semibold print:text-5xl">{titel}</h2>
      <p className="mx-auto mt-2 max-w-md print:text-xl">Halte die Handykamera auf das Bild und öffne den Link.</p>
      <QrBild text={adresse} className="mx-auto my-4 size-56 rounded-lg print:my-10 print:size-96" />
      <p className="font-mono text-base break-all select-all">{adresse}</p>
      <p className="mt-10 hidden text-xl print:block">Passwort: ______________________________</p>
      <div className="mt-4 print:hidden">
        <Weitergeben link={link} titel={titel} className="justify-center">
          <Button variant="outline" onClick={() => window.print()}><Printer aria-hidden="true" />Blatt drucken</Button>
        </Weitergeben>
      </div>
    </section>
  );
}

export function Weitergeben({ link, titel, className, children }: { link: Familienlink; titel: string; className?: string; children?: ReactNode }) {
  const adresse = adresseVon(link);
  const [kopiert, setzeKopiert] = useState("");
  const kopiere = async () => {
    try {
      await navigator.clipboard.writeText(adresse);
      setzeKopiert("Kopiert. Du kannst den Link jetzt in eine Nachricht einfügen.");
    } catch {
      setzeKopiert(`Kopieren geht hier nicht. Bitte markiere die Adresse: ${adresse}`);
    }
  };
  return (
    <>
      <div className={cn("flex flex-wrap gap-2", className)}>
        <Button onClick={() => void kopiere()}><Copy aria-hidden="true" />Link kopieren</Button>
        {"share" in navigator && (
          <Button variant="outline" onClick={() => void navigator.share({ title: titel, text: `${titel}${link.mitbau ? " zum Mitbauen" : " zum Ansehen"}. Das Passwort sage ich dir extra.`, url: adresse }).catch(() => {})}>
            <Share2 aria-hidden="true" />Verschicken
          </Button>
        )}
        {children}
      </div>
      <p role="status" className="mt-1 wrap-anywhere">{kopiert}</p>
    </>
  );
}

/** Bestehende Mitbau-Links und der Weg zu einem neuen. */
function Mitbauende({ alle }: { alle: DriveZugang["familienlink"]["alle"] }) {
  const [liste, setzeListe] = useState<Mitbauer[]>([]);
  const [laden] = useState(() => alle);
  useEffect(() => {
    laden().then((links) => setzeListe(links.flatMap((l) => l.mitbau ?? []))).catch(() => {});
  }, [laden]);
  return (
    <Kasten titel="Mitbau-Link für Vertraute">
      <p>Für jemanden, dem du vertraust, etwa Bruder oder Schwester: ganze Zweige samt Fotos eintragen, ohne Google-Konto. In den Stammbaum kommt alles erst, wenn du es durchgesehen hast.</p>
      <ul className="mt-2">
        {liste.map(({ id, name }) => (
          <li key={id}><Link to={`/teilen/mitbau/${id}`} className="flex min-h-11 items-center text-primary underline underline-offset-4">Mitbau-Link für {name}</Link></li>
        ))}
      </ul>
      <Button asChild variant="outline" className="mt-2"><Link to="/teilen/mitbau/neu"><UserPlus aria-hidden="true" />Neuer Mitbau-Link</Link></Button>
    </Kasten>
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
