import { ChevronLeft, ChevronRight, LocateFixed, MapPinned, Pause, Play, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Schaubildkopf } from "@/components/Schaubildkopf";
import { Button } from "@/components/ui/button";
import { Wanderkarte } from "@/components/Wanderkarte";
import { useBaumsicht } from "@/lib/baumsicht";
import { WEGFARBEN } from "@/lib/wegfarben";
import { kurzName } from "@/model/abfragen";
import { generationsname } from "@/model/herkunft";
import type { Person } from "@/model/typen";
import { berechneWanderung, jahrBei, type Ankunft, type Umfang, type Wanderung as Ablaufdaten } from "@/model/wanderung";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

const UMFANG: { umfang: Umfang; text: string }[] = [
  { umfang: "vorfahren", text: "Ahnen" },
  { umfang: "nachkommen", text: "Familie" },
  { umfang: "alle", text: "Alle" },
];

const kilometer = (n: number) => (n < 1 ? "unter 1 km" : `${n.toLocaleString("de-AT", { maximumFractionDigits: n < 10 ? 1 : 0 })} km`);

/** Wie die Familie von Ort zu Ort zog: Zu jeder Geburt wachsen Linien von den Geburtsorten der Eltern. */
export function Wanderung({ person }: { person: Person }) {
  const baum = useBaumsicht();
  const [wahl, setzeWahl] = useGemerkt("umfang", 0);
  const { umfang } = UMFANG[wahl]!;
  const wanderung = useMemo(() => berechneWanderung(baum, person, umfang), [baum, person, umfang]);
  const zahl = { name: "Umfang", kurz: "", wahl: [0, 1, 2], text: (i: number) => UMFANG[i]!.text, wert: wahl, onWert: setzeWahl };
  return (
    <div className="flex min-h-[calc(100dvh-var(--kopfzeile)-var(--reiter))] flex-col gap-3 p-3 max-lg:gap-2 max-lg:pt-2 lg:h-[calc(100dvh-var(--wegleiste)-1px)] lg:p-5 flach:gap-2 flach:p-3 print:min-h-0">
      <Schaubildkopf person={person} art="wanderung" titel="Wanderung der Familie" zahl={zahl} />
      {wanderung.ankuenfte.length
        ? <Ablauf key={umfang} person={person} wanderung={wanderung} umfang={umfang} />
        : (
          <div className="rounded-xl border bg-card p-4">
            <p className="text-lg">Für dieses Bild braucht es Geburtsorte, die schon auf der Karte sind. Hier gibt es noch keinen.</p>
            <Hinweise wanderung={wanderung} />
          </div>
        )}
    </div>
  );
}

/** Farben der Linien und wer nicht dabei ist. */
function Hinweise({ wanderung: { fehlen, ohneLage } }: { wanderung: Ablaufdaten }) {
  const { gast } = useStand();
  return (
    <div className="mt-2 grid gap-1 text-base leading-snug text-muted-foreground lg:mt-auto">
      <p className="flex flex-wrap gap-x-5">
        {(["vater", "mutter"] as const).map((s) => (
          <span key={s} className="flex items-center gap-2"><i aria-hidden="true" className="h-1 w-7 rounded" style={{ background: WEGFARBEN[s] }} />{s === "vater" ? "vom Vater" : "von der Mutter"}</span>
        ))}
      </p>
      {fehlen > 0 && <p>{fehlen === 1 ? "1 Person fehlt" : `${fehlen} Personen fehlen`}, weil Ort oder Jahr der Geburt nicht bekannt ist.</p>}
      {ohneLage > 0 && <p>Bei {ohneLage === 1 ? "1 Person" : `${ohneLage} Personen`} ist der Geburtsort noch nicht auf der Karte.</p>}
      {ohneLage > 0 && !gast && <Link to="/karte" className="flex min-h-11 items-center gap-2 font-medium text-primary underline underline-offset-4 schlank:min-h-8 print:hidden"><MapPinned aria-hidden="true" className="size-5" />Karte der Orte</Link>}
    </div>
  );
}

/** Bei Datum und Text genügen acht Bilder je Sekunde, die Karte zeichnet sich selbst. */
const TEXTTAKT = 120;

function Ablauf({ person, wanderung, umfang }: { person: Person; wanderung: Ablaufdaten; umfang: Umfang }) {
  const [spielt, setzeSpielt] = useState(false);
  const [folgt, setzeFolgt] = useState(true);
  const [ort, setzeOrt] = useState<string>();
  const uhr = useRef(0);
  const [zeit, setzeZeit] = useState(0);
  const { ankuenfte, dauer } = wanderung;
  const springe = (t: number) => {
    uhr.current = Math.min(Math.max(t, 0), dauer);
    setzeZeit(uhr.current);
  };
  useEffect(() => {
    if (!spielt) return;
    let vorher = performance.now();
    let gezeigt = 0;
    let bitte = requestAnimationFrame(function lauf(jetzt) {
      // War das Fenster im Hintergrund, geht es dort weiter, wo es stehen blieb.
      uhr.current = Math.min(uhr.current + Math.min(Math.max(jetzt - vorher, 0) / 1000, 0.1), dauer);
      vorher = jetzt;
      const fertig = uhr.current >= dauer;
      if (fertig || jetzt - gezeigt > TEXTTAKT) {
        gezeigt = jetzt;
        setzeZeit(uhr.current);
      }
      if (fertig) setzeSpielt(false);
      else bitte = requestAnimationFrame(lauf);
    });
    return () => cancelAnimationFrame(bitte);
  }, [spielt, dauer]);

  const stelle = ankuenfte.findLastIndex((a) => a.zeit - 1.4 <= zeit);
  const jetzige = ankuenfte[stelle];
  const zuEnde = zeit > ankuenfte.at(-1)!.zeit + 1.6;
  const spiele = () => {
    if (!spielt) {
      if (uhr.current >= dauer) springe(0);
      setzeFolgt(true);
      setzeOrt(undefined);
    }
    setzeSpielt(!spielt);
  };
  /** Etwas hinter der Geburt, damit die Linien schon da sind. */
  const geheZu = (i: number) => {
    setzeSpielt(false);
    setzeFolgt(true);
    setzeOrt(undefined);
    springe(i < ankuenfte.length ? ankuenfte[Math.max(0, i)]!.zeit + 0.05 : dauer);
  };
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 max-lg:gap-2 lg:flex-row">
        <div className="relative min-h-56 flex-1 overflow-hidden rounded-xl border lg:min-h-0 print:h-[140mm] print:flex-none">
          <Wanderkarte
            wanderung={wanderung}
            zeit={() => uhr.current}
            spielt={spielt}
            folgt={folgt}
            onFolgt={setzeFolgt}
            gewaehlt={ort}
            onOrt={(o) => {
              setzeOrt(o);
              if (o) setzeSpielt(false);
            }}
          />
          <p className="pointer-events-none absolute top-3 left-3 rounded-lg bg-card/90 px-3 py-1 font-serif text-4xl font-semibold tabular-nums shadow-sm sm:text-6xl flach:text-4xl">{jahrBei(wanderung, zeit)}</p>
          {!folgt && <Button className="absolute bottom-3 left-3 shadow-md print:hidden" onClick={() => setzeFolgt(true)}><LocateFixed aria-hidden="true" />Wieder mitfahren</Button>}
          {zeit === 0 && !spielt && (
            <Button aria-label="Wanderung abspielen" onClick={spiele} className="absolute top-1/2 left-1/2 size-24 -translate-1/2 rounded-full shadow-xl print:hidden"><Play className="ml-1.5 size-11 fill-current" /></Button>
          )}
        </div>
        {/* Neben der Karte, am Handy darunter, damit der Text keinen Ort verdeckt. Immer gleich groß, damit nichts springt. */}
        <div className="flex h-34 flex-col overflow-y-auto rounded-xl border bg-card px-3 py-2 lg:h-auto lg:w-80 lg:shrink-0 lg:p-4 flach:p-3">
          {ort ? <Ortsfeld wanderung={wanderung} schluessel={ort} zeit={zeit} onZu={() => setzeOrt(undefined)} />
            : zuEnde ? <><Schluss person={person} wanderung={wanderung} umfang={umfang} /><Hinweise wanderung={wanderung} /></>
            : zeit > 0 && jetzige ? <><Geburt ankunft={jetzige} person={person} /><div className="mt-auto max-lg:hidden"><Hinweise wanderung={wanderung} /></div></>
            : <><p className="text-lg leading-snug">Drück auf Abspielen. Zu jeder Geburt siehst du, woher Vater und Mutter kamen.</p><Hinweise wanderung={wanderung} /></>}
        </div>
      </div>
      <div className="flex items-center gap-2 rounded-xl border bg-card px-2 py-1.5 sm:gap-3 sm:px-4 flach:py-0.5 print:hidden">
        <Button size="icon" variant="ghost" aria-label="Eine Geburt zurück" onClick={() => geheZu(stelle - 1)}><ChevronLeft /></Button>
        <Button size="icon" className="shrink-0 rounded-full" aria-label={spielt ? "Anhalten" : "Abspielen"} onClick={spiele}>{spielt ? <Pause /> : <Play />}</Button>
        <Button size="icon" variant="ghost" aria-label="Eine Geburt weiter" onClick={() => geheZu(stelle + 1)}><ChevronRight /></Button>
        <input
          type="range"
          aria-label="Zeit"
          aria-valuetext={String(jahrBei(wanderung, zeit))}
          min={0}
          max={dauer}
          step="any"
          value={zeit}
          onChange={(e) => {
            setzeSpielt(false);
            setzeFolgt(true);
            springe(Number(e.target.value));
          }}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
        />
      </div>
    </>
  );
}

function Geburt({ ankunft: a, person }: { ankunft: Ankunft; person: Person }) {
  return (
    <>
      {a.ahn !== undefined && <p className="text-sm font-semibold text-muted-foreground">{a.ahn ? `${generationsname(a.ahn)} von ${person.vorname.split(" ")[0] || kurzName(person)}` : "Angekommen"}</p>}
      <p className="font-serif text-xl leading-tight font-semibold sm:text-2xl">{kurzName(a.person)}</p>
      <p className="text-lg leading-snug">{Math.floor(a.jahr)} {a.ort.ungefaehr ? "irgendwo in" : "in"} {a.ort.name} geboren</p>
      {a.wege.map((w) => (
        <p key={w.seite} className="flex items-baseline gap-2 leading-snug">
          <i aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: WEGFARBEN[w.seite] }} />
          <span>{w.seite === "vater" ? "Vater" : "Mutter"} aus {w.von.schluessel === a.ort.schluessel ? "demselben Ort" : w.von.ungefaehr || a.ort.ungefaehr ? w.von.name : `${w.von.name}, ${kilometer(w.km)}`}</span>
        </p>
      ))}
    </>
  );
}

function Schluss({ person, wanderung: { ankuenfte, weiteste }, umfang }: { person: Person; wanderung: Ablaufdaten; umfang: Umfang }) {
  const orte = new Set(ankuenfte.map((a) => a.ort.schluessel)).size;
  const jahre = Math.floor(ankuenfte.at(-1)!.jahr) - Math.floor(ankuenfte[0]!.jahr);
  const wer = { vorfahren: `Woher ${kurzName(person)} kommt`, nachkommen: `Vorfahren und Nachkommen von ${kurzName(person)}`, alle: "Alle im Stammbaum" }[umfang];
  return (
    <>
      <p className="font-serif text-xl leading-tight font-semibold sm:text-2xl">{wer}</p>
      <p className="text-lg leading-snug">
        {ankuenfte.length === 1 ? "1 Geburt" : `${ankuenfte.length} Geburten`} an {orte === 1 ? "1 Ort" : `${orte} Orten`}{jahre > 0 && ` in ${jahre === 1 ? "1 Jahr" : `${jahre} Jahren`}`}
      </p>
      {weiteste && weiteste.weg.km > 1 && (
        <p className="leading-snug">Weitester Weg: von {weiteste.weg.von.name} nach {weiteste.ankunft.ort.name}, {kilometer(weiteste.weg.km)}, Geburt von {kurzName(weiteste.ankunft.person)}</p>
      )}
    </>
  );
}

/** Wer an einem Ort zur Welt kam. */
function Ortsfeld({ wanderung: { ankuenfte }, schluessel, zeit, onZu }: { wanderung: Ablaufdaten; schluessel: string; zeit: number; onZu: () => void }) {
  const hier = ankuenfte.filter((a) => a.ort.schluessel === schluessel && a.zeit <= zeit);
  const name = ankuenfte.flatMap((a) => [a.ort, ...a.wege.map((w) => w.von)]).find((s) => s.schluessel === schluessel)?.name;
  return (
    <div>
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 text-2xl font-semibold wrap-break-word">{name}</h2>
        <Button size="icon" variant="ghost" aria-label="Schließen" onClick={onZu}><X /></Button>
      </div>
      <p>{hier.length === 0 ? "Bis zu diesem Jahr ist hier niemand aus dem Bild geboren." : hier.length === 1 ? "1 Person ist hier geboren." : `${hier.length} Personen sind hier geboren.`}</p>
      <ul className="-mx-2 mt-1">{hier.map((a) => <li key={a.person.id}><PersonenZeile person={a.person} /></li>)}</ul>
    </div>
  );
}
