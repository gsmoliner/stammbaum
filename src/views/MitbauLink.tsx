import { KeyRound, RefreshCw, Share2, Unlink } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { BriefkastenCode } from "@/components/BriefkastenCode";
import { Kasten } from "@/components/Kasten";
import { PersonenZuordnung } from "@/components/PersonenZuordnung";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { kennungFuerMitbau, type Familienlink } from "@/drive/familienlink";
import { passwortVorschlag } from "@/lib/passwort";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { lebtVielleicht } from "@/model/abfragen";
import { neueId } from "@/model/bearbeiten";
import { titelVon } from "@/model/titel";
import { ohneVerborgene } from "@/model/verborgen";
import type { DriveZugang } from "@/stand/kontext";
import { useStand } from "@/stand/kontext";
import { Teilen, Weitergeben } from "@/views/FamilienLink";

const KUERZESTES = 8;
const LAENGSTER_NAME = 40;

/** Eigener Link für eine vertraute Person, die ganze Zweige mitbaut. Eingetragen ist etwas erst nach dem Durchsehen. */
export function MitbauLink() {
  const { id = "neu" } = useParams();
  const { drive, beispiel } = useStand();
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  return (
    <div className="linkblatt mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5 print:p-0">
      <div className="print:hidden">
        <h1 className="text-3xl font-semibold sm:text-4xl">Mitbau-Link</h1>
        <p className="mt-2 text-lg">Für jemanden, dem du vertraust: ganze Zweige samt Fotos eintragen, mit Passwort und ohne Google-Konto. Was kommt, siehst du zuerst durch.</p>
      </div>
      {drive && verbunden ? (
        <Verwaltung key={id} id={id} link={drive.familienlink} ergaenzungen={drive.ergaenzungen} />
      ) : (
        <Kasten titel="Zuerst mit Google verbinden">
          <p>{beispiel ? "Das Beispiel lässt sich nicht teilen." : "Der Link liegt verschlüsselt in deinem Google Drive."}</p>
          {drive && <Button className="mt-4" onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>Mit Google verbinden</Button>}
        </Kasten>
      )}
    </div>
  );
}

interface Props {
  id: string;
  link: DriveZugang["familienlink"];
  ergaenzungen: DriveZugang["ergaenzungen"];
}

function Verwaltung({ id, link: zugang, ergaenzungen }: Props) {
  const { baum } = useStand();
  const navigiere = useNavigate();
  const [lage, setzeLage] = useState<"laedt" | "fremd" | "fehler" | "weg" | "bereit">("laedt");
  const [link, setzeLink] = useState<Familienlink>();
  const [name, setzeName] = useState("");
  const [passwort, setzePasswort] = useState(passwortVorschlag);
  const [ausgenommen, setzeAusgenommen] = useState<string[]>([]);
  const [briefkasten, setzeBriefkasten] = useState(false);
  const [wartet, setzeWartet] = useState(false);
  const [meldung, setzeMeldung] = useState("");
  const [abschalten, setzeAbschalten] = useState(false);
  // Nur nach dem Speichern weitergeben lassen, nicht neben einer Fehlermeldung.
  const [frisch, setzeFrisch] = useState(false);

  // Nur einmal laden; `zugang` ist bei jeder Änderung am Stammbaum ein neues Objekt.
  const [anfang] = useState({ zugang, ergaenzungen });
  useEffect(() => {
    void (async () => {
      try {
        if (!(await anfang.zugang.darf())) return setzeLage("fremd");
        const da = id === "neu" ? undefined : await anfang.zugang.lade(kennungFuerMitbau(id));
        if (id !== "neu" && !da) return setzeLage("weg");
        if (da) {
          setzeLink(da);
          setzeName(da.mitbau?.name ?? "");
          setzePasswort(da.passwort);
        }
        // Wer beim Familien-Link nicht gezeigt werden will, will es hier wohl auch nicht.
        setzeAusgenommen((da ?? (await anfang.zugang.lade()))?.ausgenommen ?? []);
        setzeBriefkasten(!!(await anfang.ergaenzungen.lade())?.code);
        setzeLage("bereit");
      } catch {
        setzeLage("fehler");
      }
    })();
  }, [anfang, id]);
  const lebende = useMemo(() => Object.values(ohneVerborgene(baum).personen).filter((p) => lebtVielleicht(p)), [baum]);

  const fuer = name.trim();
  const veraendert = !!link && (passwort.trim() !== link.passwort || [...ausgenommen].sort().join() !== [...(link.ausgenommen ?? [])].sort().join());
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
      const mitbau = link?.mitbau ?? { id: neueId("b").slice(2), name: fuer };
      const neu = await zugang.speichere({ passwort: passwort.trim(), geschichten: [], lebende: "daten", mitbau, ausgenommen: ausgenommen.filter((p) => p in baum.personen) });
      setzeLink(neu);
      setzePasswort(neu.passwort);
      setzeFrisch(true);
      return link ? "Der Link zeigt jetzt den neuesten Stand." : "Der Link ist fertig. Schick ihn gleich weiter.";
    });
  const { frage, erlaube } = useVerlassensfrage(link ? veraendert : !!fuer, link ? "Die Änderungen am Link sind noch nicht übernommen. Er zeigt weiter, was er bisher gezeigt hat." : "Der Link ist noch nicht erstellt.",
    link && !kurz && !wartet ? { wort: "Speichern", tu: speichere } : undefined);

  if (lage === "laedt") return <p role="status" className="mt-8 text-muted-foreground">Wird geladen …</p>;
  if (lage === "fremd") return <Kasten titel="Nur der Eigentümer kann teilen"><p>Dieser Stammbaum liegt in einem anderen Google Drive. Bitte frag dort nach einem Mitbau-Link.</p></Kasten>;
  if (lage === "fehler") return <Kasten titel="Google Drive ist gerade nicht erreichbar"><p>Bitte öffne diese Seite später noch einmal.</p></Kasten>;
  if (lage === "weg") return <Kasten titel="Diesen Mitbau-Link gibt es nicht mehr"><Button asChild variant="outline"><Link to="/zusammen">Zu „Teilen und mitarbeiten“</Link></Button></Kasten>;

  const titel = `${titelVon(baum)}, für ${fuer}`;
  return (
    <>
      {frage}
      {link && <Teilen link={link} titel={titel} />}
      <div className="print:hidden">
        <Kasten titel="Für wen?">
          {link ? (
            <p className="text-lg font-semibold wrap-break-word">{fuer}</p>
          ) : (
            <>
              <Label htmlFor="mitbau-name" className="text-base">Name</Label>
              <Input id="mitbau-name" className="mt-1.5" value={name} maxLength={LAENGSTER_NAME} onChange={(e) => setzeName(e.target.value)} autoComplete="off" />
            </>
          )}
          <p className="mt-2 text-muted-foreground">Unter diesem Namen steht alles, was über den Link kommt. Gib jeder Person einen eigenen, dann kannst du ihn einzeln abschalten.</p>
        </Kasten>
        <Kasten titel="Was dieser Link zeigt und kann">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Von Lebenden</strong> auch Geburtsdatum, Geburtsort, Hochzeit und Beruf, auch von Kindern.</li>
            <li><strong>Nie</strong> vertrauliche Notizen, Adressen und Telefonnummern von Lebenden, Todesursachen und Personen, die du für Gäste ausgeblendet hast. Lebensgeschichten nur, wenn du sie beim Familien-Link freigegeben hast.</li>
            <li><strong>Eintragen</strong> geht überall, auch an eigenen neuen Personen. Löschen geht nicht.</li>
            <li><strong>In den Stammbaum</strong> kommt nur, was du unter „Neu von {fuer || "…"}“ übernimmst. Es kommt an, sobald bei dir die App offen ist.</li>
          </ul>
          <h3 className="mt-5 font-serif text-xl font-semibold">Wer möchte das nicht?</h3>
          <p>Von diesen Lebenden bleibt es bei Name, Foto und Verwandtschaft.</p>
          <PersonenZuordnung personIds={ausgenommen} onPersonIds={setzeAusgenommen} auswahl={lebende} hinzufuegen="Person ausnehmen" entfernen="nicht mehr ausnehmen" />
        </Kasten>
        {!briefkasten && (
          <BriefkastenCode
            text="Einträge kommen verschlüsselt in einem Briefkasten an. Dafür fragt die App einmal nach dem Code und danach nicht mehr. Im Link steht er nie."
            onCode={async (code) => { await ergaenzungen.verbinde(code); setzeBriefkasten(true); }}
          />
        )}
        <Kasten titel="Passwort">
          <Label htmlFor="link-passwort" className="text-base">Mindestens {KUERZESTES} Zeichen</Label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Input id="link-passwort" className="min-w-[min(14rem,100%)] flex-1" value={passwort} onChange={(e) => setzePasswort(e.target.value)} autoComplete="off" spellCheck={false} />
            <Button variant="outline" onClick={() => setzePasswort(passwortVorschlag())}><KeyRound aria-hidden="true" />Anderer Vorschlag</Button>
          </div>
          <p className="mt-2 text-muted-foreground">Sag das Passwort am besten persönlich oder am Telefon weiter, getrennt vom Link.</p>
        </Kasten>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={() => void speichere()} disabled={wartet || kurz || !fuer || !briefkasten}>
            {link ? <RefreshCw aria-hidden="true" /> : <Share2 aria-hidden="true" />}
            {wartet ? "Bitte warten …" : link ? (veraendert ? "Änderungen übernehmen" : "Jetzt aktualisieren") : "Link erstellen"}
          </Button>
          {link && <Button size="lg" variant="outline" disabled={wartet} onClick={() => setzeAbschalten(true)}><Unlink aria-hidden="true" />Link abschalten</Button>}
        </div>
        {!link && (!fuer || !briefkasten) && <p className="mt-2 text-muted-foreground">{!fuer ? "Schreib zuerst oben, für wen der Link ist." : "Verbinde zuerst den Briefkasten."}</p>}
        {kurz && <p className="mt-2 text-muted-foreground">Das Passwort braucht mindestens {KUERZESTES} Zeichen.</p>}
        <p role="status" className="mt-3 font-medium">{meldung}</p>
        {link && frisch && <div className="my-2"><Weitergeben link={link} /></div>}
        {link && <p className="text-muted-foreground">Zuletzt aktualisiert am {new Date(link.zeit).toLocaleString("de-AT", { dateStyle: "long", timeStyle: "short" })}. Nach Änderungen am Stammbaum geschieht das von selbst.</p>}
      </div>
      <AlertDialog open={abschalten} onOpenChange={setzeAbschalten}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mitbau-Link für {fuer} abschalten?</AlertDialogTitle>
            <AlertDialogDescription>Der Link gilt dann nicht mehr. Andere Links und dein Stammbaum bleiben, und was schon angekommen ist, kannst du weiter durchsehen.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                void tu(async () => {
                  await zugang.schalteAb(kennungFuerMitbau(link!.mitbau!.id));
                  erlaube();
                  void navigiere("/zusammen", { replace: true });
                  return "";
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
