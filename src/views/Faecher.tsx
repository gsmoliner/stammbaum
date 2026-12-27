import type { ZoomTransform } from "d3";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { Leiter } from "@/components/Ahnenbilder";
import { KNOPFREIHE, Zoomknoepfe, Zoomleiste } from "@/components/Baumteile";
import { Feld } from "@/components/Faecherfeld";
import { Herkunft } from "@/components/Herkunft";
import { Lebenslinien } from "@/components/Lebenslinien";
import { NichtGefunden } from "@/components/NichtGefunden";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Schaubildkopf } from "@/components/Schaubildkopf";
import { Weltlinien, Weltmarken } from "@/components/Weltgeschichte";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { druckmass, useAusschnitt } from "@/lib/ausschnitt";
import { useBaumsicht } from "@/lib/baumsicht";
import { schalteWeltgeschichte, useWeltgeschichte } from "@/lib/geraeteschalter";
import { schaubildadresse, SCHAUBILDER, type Flaechenart } from "@/lib/schaubilder";
import { useFlach, useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { berechneLeiter, partnerVon } from "@/model/ahnenbilder";
import type { Baumbild } from "@/model/baumlayout";
import { berechneDoppelfaecher, MITTE, SPALT, type Faecherfeld } from "@/model/doppelfaecher";
import { berechneFaecher } from "@/model/faecher";
import { belegtext, berechneHerkunft, generationsname, herkunftsrahmen, type Station } from "@/model/herkunft";
import { alsJahr, berechneLebenslinien, lebensmitte, lebensrahmen, xVon, type Lebensbild } from "@/model/lebenslinien";
import type { Person, Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { kopfhoehe, weltsatz, type Weltereignis } from "@/model/weltgeschichte";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useMerkzettel } from "@/stand/weg";
import { Gesichter } from "@/views/Gesichter";
import { ImGleichenAlter } from "@/views/ImGleichenAlter";
import { Vornamen } from "@/views/Vornamen";
import { Wanderung } from "@/views/Wanderung";

/** Fächer: innen Bögen mit Schrift entlang der Rundung, ab dieser Generation Schrift nach außen. */
const RADIAL_AB = 4;
const RADIEN = [0, 105, 205, 305, 405, 575, 735, 885];

/** Schaubilder zu einer Person. */
export function Faecher() {
  const { zuletzt } = useStand();
  const baum = useBaumsicht();
  const { id = zuletzt[0] ?? startpersonId(baum) ?? "" } = useParams();
  const person = baum.personen[id];
  const [suche] = useSearchParams();
  // Bis 0.71.0 gab es statt des Doppelfächers den Stern; alte Lesezeichen sollen weiter passen.
  const gewuenscht = suche.get("art") === "stern" ? "doppel" : suche.get("art");
  // Auch „ring“ und „ringe“ (bis 0.74.0) und „tisch“ (bis 0.97.0) gibt es nicht mehr, dafür kommt der Fächer.
  const art = SCHAUBILDER.find((a) => a.art === gewuenscht)?.art ?? "faecher";
  // Hier gemerkt, damit das Alter bleibt, wenn jemand anderer in die Mitte kommt.
  const [alter, setzeAlter] = useGemerkt("alter", 30);
  if (!person) return <NichtGefunden />;
  if (art === "alter") return <ImGleichenAlter key={id} person={person} alter={alter} onAlter={setzeAlter} />;
  if (art === "namen") return <Vornamen key={id} person={person} />;
  if (art === "wanderung") return <Wanderung key={id} person={person} />;
  if (art === "gesichter") return <Gesichter key={id} person={person} />;
  return <Bild key={`${id} ${art}`} person={person} art={art} />;
}

interface Ansicht {
  titel: string;
  flaeche: string;
  /** Wählbare Generationen und womit es beginnt. */
  generationen: { wahl: number[]; anfang: number };
  /** Größe zu Beginn am Computer; 0 zeigt gleich das ganze Bild. */
  start: number;
}
const WENIGE = { wahl: [2, 3, 4, 5, 6], anfang: 3 };
const ANSICHTEN: Record<Flaechenart, Ansicht> = {
  faecher: { titel: "Vorfahren", flaeche: "Fächer der Vorfahren", generationen: { wahl: [4, 5, 6], anfang: 5 }, start: 0.4 },
  leiter: { titel: "Vorfahren", flaeche: "Leiter der Vorfahren", generationen: WENIGE, start: 0.6 },
  herkunft: { titel: "Herkunft", flaeche: "Orte der Vorfahren als Fluss", generationen: { wahl: [3, 4, 5, 6], anfang: 5 }, start: 0 },
  doppel: { titel: "Vorfahren und Nachkommen", flaeche: "Doppelfächer der Vorfahren und Nachkommen", generationen: WENIGE, start: 0 },
  leben: { titel: "Lebenslinien", flaeche: "Lebenslinien der Vorfahren und Nachkommen", generationen: { wahl: [1, 2, 3, 4, 5, 6], anfang: 2 }, start: 0.7 },
};

function Bild({ person, art }: { person: Person; art: Flaechenart }) {
  const baum = useBaumsicht();
  const navigiere = useNavigate();
  const flach = useFlach();
  const schmal = useSchmal();
  const ansicht = ANSICHTEN[art];
  const [generationen, setzeGenerationen] = useGemerkt("generationen", ansicht.generationen.anfang);
  const [station, setzeStation] = useState<Station>();
  const moegliche = useMemo(() => (art === "leiter" ? partnerVon(baum, person) : []), [baum, person, art]);
  const [partnerId, setzePartnerId] = useGemerkt<string | undefined>("partner", undefined);
  const partner = moegliche.find((p) => p.id === partnerId) ?? moegliche[0];
  const gemerkt = useMerkzettel<ZoomTransform>(`ausschnitt ${art}`);
  const waehle = (p: Person) => void navigiere(schaubildadresse(p.id, art));
  const { rahmen, inhalt, mitte: gesetzt, satz, gestrichelt, leben } = useMemo(() => zeichne(baum, person, partner, art, generationen, schmal), [baum, person, partner, art, generationen, schmal]);
  const welt = useWeltgeschichte() ? leben : undefined;
  const [ereignis, setzeEreignis] = useState<Weltereignis>();
  const leiste = useRef<SVGGElement>(null);
  // Beim Verschieben bleiben die Beschriftungen am oberen Rand stehen.
  const oben = useRef(-Infinity);
  const schiebeLeiste = leben && ((sichtbar?: { y: number }) => {
    oben.current = sichtbar?.y ?? oben.current;
    if (leiste.current) leiste.current.style.transform = `translateY(${Math.max(0, oben.current - rahmen.y)}px)`;
  });
  const bild = useMemo(() => {
    const mitte = gesetzt ?? (art === "faecher" ? { x: 0, y: rahmen.y / 2 } : { x: 0, y: 0 });
    return { kaesten: [], linien: [], rahmen, mitte };
  }, [rahmen, gesetzt, art]);
  const { flaeche, ebene, passeEin, vergroessere } = useAusschnitt(bild, {
    gemerkt,
    onAusschnitt: schiebeLeiste,
    ...(schmal
      // Am Handy ist zu Beginn alles zu sehen, zum Lesen zoomt man hinein. Bei Leiter und Lebenslinien wäre so kein Name mehr zu lesen.
      ? { kleinster: 0.05, startgroesse: { leiter: 0.35, leben: 0.5 }[art as string] ?? 0, rand: 8, unten: KNOPFREIHE }
      : { kleinster: ["doppel", "leben"].includes(art) ? 0.1 : 0.2, startgroesse: ansicht.start }),
  });
  // Beim Einschalten ist die Leiste neu und steht sonst ganz oben im Bild.
  useLayoutEffect(() => schiebeLeiste?.());
  const zahl = { name: "Generationen", kurz: "Gen.", wahl: ansicht.generationen.wahl, wert: generationen, onWert: setzeGenerationen };

  // Am Handy im Bild neben den Knöpfen zum Zoomen, darunter kostete er eine eigene Zeile.
  const schalter = leben && (
    <Label className={schmal ? "absolute bottom-2 left-2 h-11 rounded-full border bg-card px-3 text-base shadow-md print:hidden" : "min-h-11 text-base flach:min-h-9"}>
      <Switch checked={!!welt} onCheckedChange={schalteWeltgeschichte} />
      Weltgeschichte
    </Label>
  );

  return (
    <div className="flex min-h-[calc(100dvh-var(--kopfzeile)-var(--reiter))] print:min-h-0 flex-col gap-3 p-3 max-lg:gap-2 max-lg:pt-2 lg:h-[calc(100dvh-var(--wegleiste)-1px)] lg:p-5 flach:gap-2 flach:p-3">
      <Schaubildkopf person={person} art={art} titel={ansicht.titel} zahl={zahl} />
      <div
        ref={flaeche}
        role="group"
        aria-label={`${ansicht.flaeche}, mit der Maus oder dem Finger verschiebbar`}
        className="druckflaeche relative min-h-56 flex-1 lg:min-h-0 cursor-grab touch-none overflow-hidden rounded-xl border border-baumlinie/50 bg-baumflaeche active:cursor-grabbing"
        onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
      >
        <div
          ref={ebene}
          className="druckebene absolute top-0 left-0 origin-top-left"
          style={druckmass(bild)}
        >
          <svg
            className="absolute overflow-visible"
            style={{ left: rahmen.x, top: rahmen.y }}
            width={rahmen.breite}
            height={rahmen.hoehe}
            viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
          >
            {welt && <Weltlinien bild={welt} gewaehlt={ereignis} />}
            {inhalt(waehle, setzeStation, welt && ereignis && xVon(welt, alsJahr(ereignis.von)))}
            {welt && <Weltmarken bild={welt} gewaehlt={ereignis} onWahl={setzeEreignis} leiste={leiste} />}
          </svg>
        </div>
        {schmal ? <Zoomknoepfe vergroessere={vergroessere} passeEin={passeEin} /> : <Zoomleiste vergroessere={vergroessere} passeEin={passeEin} />}
        {schmal && schalter}
      </div>
      {/* Unter dem Bild, damit es in jeder Ansicht an derselben Stelle beginnt. */}
      <div data-dicht={flach ? "" : undefined} className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 flach:min-h-0 print:hidden">
        {moegliche.length > 1 && (
          <NativeSelect aria-label="Partner/in" value={partner!.id} onChange={(e) => setzePartnerId(e.target.value)}>
            {moegliche.map((p) => <NativeSelectOption key={p.id} value={p.id}>mit {kurzName(p)}</NativeSelectOption>)}
          </NativeSelect>
        )}
        {!schmal && schalter}
        <p className={cn("min-w-0 flex-1 text-lg leading-snug max-lg:text-base flach:text-base", leben && "h-[2lh] overflow-y-auto max-lg:h-[3lh]")}>{welt && ereignis ? weltsatz(welt, ereignis) : satz}{gestrichelt && " Gestrichelt: Stief-, Adoptiv- oder Pflegeeltern."}</p>
      </div>
      <Stationsliste station={station} onZu={() => setzeStation(undefined)} />
    </div>
  );
}

/** Wer in einer Generation von einem Ort kommt. */
function Stationsliste({ station: s, onZu }: { station: Station | undefined; onZu: () => void }) {
  return (
    <Dialog open={!!s} onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">{s?.ort}</DialogTitle>
          <DialogDescription className="text-lg">{s?.generation ? generationsname(s.generation) : "Die Person selbst"}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-1">
          {s?.ahnen.map(({ person, beleg }) => <li key={person.id}><PersonenZeile person={person} zusatz={belegtext(beleg, person)} /></li>)}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

type Waehle = (p: Person) => void;

interface Zeichnung {
  rahmen: Baumbild["rahmen"];
  inhalt: (waehle: Waehle, zeigeStation: (s: Station) => void, marke?: number) => ReactNode;
  mitte?: Baumbild["mitte"];
  /** Ein Satz unter dem Bild, der sagt, was es zeigt. */
  satz: string;
  /** Jemand ist nicht leiblich verbunden und gestrichelt gezeichnet. */
  gestrichelt?: boolean;
  /** Nur bei den Lebenslinien: worauf die Weltgeschichte liegt. */
  leben?: Lebensbild;
}

function zeichne(baum: Stammbaum, person: Person, partner: Person | undefined, art: Flaechenart, generationen: number, schmal: boolean): Zeichnung {
  if (art === "leben") {
    const bild = berechneLebenslinien(baum, person, generationen);
    const andere = bild.linien.filter((l) => l.rolle !== "mitte");
    const gemeinsam = andere.filter((l) => l.gemeinsam).length;
    const da = andere.length < bild.linien.length;
    const satz = [
      da && andere.length > 0 && `Zur selben Zeit wie ${person.vorname || kurzName(person)} haben ${gemeinsam} von ${andere.length} gelebt, die übrigen sind blasser.`,
      bild.ohneJahr > 0 && `${bild.ohneJahr === 1 ? "1 Person fehlt" : `${bild.ohneJahr} Personen fehlen`}, weil keine Jahreszahl eingetragen ist.`,
    ].filter(Boolean).join(" ");
    const rahmen = lebensrahmen(bild);
    // Der Platz für die Weltgeschichte bleibt auch, wenn sie ausgeschaltet ist, sonst spränge das Bild beim Umschalten.
    const kopf = kopfhoehe(bild);
    return { rahmen: { ...rahmen, y: -kopf, hoehe: rahmen.hoehe + kopf }, mitte: lebensmitte(bild), leben: bild, satz, gestrichelt: bild.abstammung.some((a) => a.gestrichelt), inhalt: (waehle, _, marke) => <Lebenslinien bild={bild} onWahl={waehle} marke={marke} /> };
  }
  if (art === "herkunft") {
    const bild = berechneHerkunft(baum, person, generationen);
    return { rahmen: herkunftsrahmen(bild), inhalt: (_, zeigeStation) => <Herkunft bild={bild} onStation={zeigeStation} />, satz: "Je breiter der Strom, desto mehr Vorfahren kommen von dort. Wähle einen Ort, um zu sehen, wer." };
  }
  if (art === "leiter") {
    const { schilder, linien, rahmen, mitte } = berechneLeiter(baum, person, partner, generationen, schmal);
    const satz = schmal ? "Nach rechts geht es zu den Eltern, der Vater steht immer über der Mutter." : partner
      ? `Links die Vorfahren von ${kurzName(person)}, rechts die von ${kurzName(partner)}.`
      : "Links die Vorfahren des Vaters, rechts die der Mutter.";
    return { rahmen, mitte, satz, gestrichelt: schilder.some((s) => s.wort), inhalt: (waehle) => <Leiter schilder={schilder} linien={linien} onWahl={waehle} /> };
  }
  if (art === "doppel") {
    const { oben, unten, radius } = berechneDoppelfaecher(baum, person, generationen);
    const r = Math.max(radius.oben, radius.unten);
    const [hoch, tief] = [radius.oben + SPALT, radius.unten + SPALT];
    return {
      rahmen: { x: -r, y: -hoch, breite: 2 * r, hoehe: hoch + tief },
      mitte: { x: 0, y: 0 },
      satz: "Oben die Vorfahren, unten die Nachkommen, die Ältesten links.",
      gestrichelt: [...oben, ...unten].some((f) => f.wort),
      inhalt: (waehle) => (
        <>
          <g transform={`translate(0,${-SPALT})`}>{oben.map((f) => <Feld key={f.schluessel} feld={f} onWahl={waehle} />)}</g>
          <g transform={`translate(0,${SPALT})`}>{unten.map((f) => <Feld key={f.schluessel} feld={f} onWahl={waehle} />)}</g>
          <Feld feld={{ schluessel: "mitte", person, generation: 0, von: -Math.PI, bis: Math.PI, innen: 0, aussen: MITTE, schrift: "mitte" }} onWahl={waehle} />
        </>
      ),
    };
  }
  const felder = berechneFaecher(baum, person, generationen).map(({ generation: g, platz, ...s }) => {
    const breite = Math.PI / 2 ** g;
    const schrift: Faecherfeld["schrift"] = !g ? "mitte" : g < RADIAL_AB ? "bogen" : "strahl";
    return { ...s, generation: g, von: -Math.PI / 2 + platz * breite, bis: -Math.PI / 2 + (platz + 1) * breite, innen: RADIEN[g]!, aussen: RADIEN[g + 1]!, schrift };
  });
  // Nur so weit, wie etwas eingetragen ist; sonst wäre der Fächer bei wenigen Vorfahren winzig.
  const r = RADIEN[Math.max(...felder.map((f) => f.generation)) + 1]!;
  return {
    rahmen: { x: -r, y: -r, breite: 2 * r, hoehe: r + 8 },
    satz: "Innen die Eltern, nach außen mit jedem Bogen eine Generation weiter zurück. Ein Klick stellt jemanden in die Mitte.",
    gestrichelt: felder.some((f) => f.wort),
    inhalt: (waehle) => felder.map((f) => <Feld key={f.schluessel} feld={f} onWahl={waehle} />),
  };
}
