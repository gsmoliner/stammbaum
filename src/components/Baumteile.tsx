import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronRight, ChevronsDown, ChevronsLeft, ChevronsRight, ChevronsUp, House, LocateFixed, Minus, Network, Pencil, Plus, RotateCcw, UserRound, X } from "lucide-react";
import { Fragment, memo, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Angehoerige } from "@/components/Angehoerige";
import { Bildnis } from "@/components/Bildnis";
import { Datenluecken } from "@/components/Datenluecken";
import { EigeneBeitraege } from "@/components/EigeneBeitraege";
import { PartnerschaftFenster } from "@/components/PartnerschaftFenster";
import { Kurzhinweise } from "@/components/Kurzhinweise";
import type { Bezug } from "@/components/PersonHinzufuegen";
import { Vorschlagsinhalt } from "@/components/Lueckenvorschlag";
import { Ringschild } from "@/components/Ringschild";
import { Button } from "@/components/ui/button";
import type { useAusschnitt } from "@/lib/ausschnitt";
import { useKurzhinweise } from "@/lib/ersteschritte";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { hinweisErledigt, useHinweisOffen } from "@/lib/hinweis";
import { useRichtung } from "@/lib/richtung";
import { cn } from "@/lib/utils";
import { alterText, elternVon, familienVon, istUnverheiratet, istVerstorben, kastenzeile, kurzName, lebensjahre, lebenszeile, paarname, partnerIn, partnerwort, PARTNERWORT, vollerName } from "@/model/abfragen";
import { ab, KASTEN, weitereVorfahren, type Baumbild, type Kasten, type Linie } from "@/model/baumlayout";
import { fehlendeEltern } from "@/model/bearbeiten";
import type { Lueckenvorschlag } from "@/model/funde";
import type { Klappe } from "@/model/geschwister";
import { KLEINER_KASTEN } from "@/model/gesamtlayout";
import { istLiegend, mitRundenEcken, type Richtung } from "@/model/richtung";
import { hauptfoto } from "@/model/fotos";
import { istVerwitwet } from "@/model/paartext";
import { andereNamen } from "@/model/namen";
import type { Elternseite } from "@/model/seiten";
import type { Person, Stammbaum } from "@/model/typen";
import { letzterWohnort } from "@/model/wohnort";
import { Echt } from "@/stand/Echt";
import { useFoto, useStand } from "@/stand/kontext";
import { geschwisterBezug } from "@/model/zusammengehoerig";

interface LinienProps {
  bild: Pick<Baumbild, "rahmen" | "linien">;
  grund?: string;
  /** Zu verfolgende Linien: Sie werden kräftig, alle anderen blass. */
  hervor?: ReadonlySet<string>;
}

export const Linien = memo(function Linien({ bild: { rahmen, linien }, grund, hervor }: LinienProps) {
  return (
    <svg
      aria-hidden="true"
      className="absolute fill-none stroke-baumlinie"
      style={{ left: rahmen.x, top: rahmen.y }}
      width={rahmen.breite}
      height={rahmen.hoehe}
      viewBox={`${rahmen.x} ${rahmen.y} ${rahmen.breite} ${rahmen.hoehe}`}
    >
      <g opacity={hervor?.size ? 0.35 : undefined}>
        {/* Durchgezogene zuletzt: Wo beide übereinander liegen, sähe sonst auch die zu leiblichen Eltern gestrichelt aus. */}
        {[...linien].sort((a, b) => Number(!!b.gestrichelt) - Number(!!a.gestrichelt)).map((l) => <Strich key={l.schluessel} art={l.einfach && l.art !== "offen" ? "kind" : l.art} d={mitRundenEcken(l.pfad)} grund={grund} gestrichelt={l.gestrichelt} />)}
      </g>
      {hervor && hervor.size > 0 && (
        <g data-verfolgt="" className="stroke-primary">
          {linien.filter((l) => hervor.has(l.schluessel)).map((l) => <Strich key={l.schluessel} art={l.einfach && l.art !== "offen" ? "kind" : l.art} d={mitRundenEcken(l.pfad)} grund={grund} gestrichelt={l.gestrichelt} kraeftig />)}
        </g>
      )}
    </svg>
  );
});

/** Die Ehe als doppelte Linie: breit in der Linienfarbe, darüber schmal in der Farbe des Grundes. */
function Strich({ art, d, grund = "var(--baumflaeche)", kraeftig, gestrichelt }: { art: Linie["art"]; d: string; grund?: string; kraeftig?: boolean; gestrichelt?: boolean }) {
  return (
    <>
      <path d={d} {...LINIENART[art]} {...(gestrichelt && NICHT_LEIBLICH)} {...(kraeftig && art === "kind" && { strokeWidth: 6 })} />
      {art === "ehe" && <path d={d} strokeWidth={3} style={{ stroke: grund }} />}
    </>
  );
}

const LINIENART = {
  ehe: { strokeWidth: 7 },
  paar: { strokeWidth: 4 },
  partner: { strokeWidth: 3, strokeDasharray: "9 6" },
  getrennt: { strokeWidth: 2, strokeDasharray: "3 5" },
  kind: { strokeWidth: 2 },
  offen: { strokeWidth: 2, strokeDasharray: "6 6" },
};

/** Zu Stief-, Adoptiv- und Pflegeeltern; etwas kräftiger als die Linie zu leiblichen, sonst verlieren sich die Striche. */
const NICHT_LEIBLICH = { strokeWidth: 3, strokeDasharray: "10 6" };

const SCHILD = "absolute flex h-[26px] w-max -translate-x-1/2 -translate-y-1/2 items-center rounded-full border-2 border-dashed border-baumlinie bg-card px-[8px] text-[18px] leading-none whitespace-nowrap text-foreground";

/** „adoptiert“, „Stiefvater“ … an der gestrichelten Linie; liegt über den Kästchen, blockiert aber keinen Klick. */
export function Elternschilder({ linien }: { linien: Linie[] }) {
  return linien.map(({ schluessel, schild }) => schild && (
    <span key={schluessel} data-elternart="" className={cn(SCHILD, "pointer-events-none")} style={{ left: schild.x, top: schild.y }}>{schild.text}</span>
  ));
}

/** Die in der Ahnenforschung üblichen Zeichen: verschlungene Ringe für die Ehe, getrennte für die Scheidung. */
const RINGE = {
  ehe: <><circle cx="14.5" cy="14" r="5" /><circle cx="21.5" cy="14" r="5" /></>,
  getrennt: <><circle cx="10.5" cy="14" r="4.5" /><circle cx="25.5" cy="14" r="4.5" /><path d="M18 6V22" /></>,
  partner: <><circle cx="11.5" cy="14" r="4.5" /><circle cx="24.5" cy="14" r="4.5" /></>,
};
type Zeichenart = keyof typeof RINGE;

/** Rücken zusammen, damit im selben Rahmen das † Platz hat; größer dürfte er neben den Kästchen nicht sein. */
const RINGE_VERWITWET = {
  ehe: <><circle cx="10.5" cy="14" r="4.5" /><circle cx="17" cy="14" r="4.5" /></>,
  partner: <><circle cx="8" cy="14" r="3.75" /><circle cx="18" cy="14" r="3.75" /></>,
};

const zeichenVerwitwet = (baum: Stammbaum, familieId: string, gast: boolean) => {
  const familie = baum.familien[familieId];
  return !!familie && istVerwitwet(baum, familie, gast);
};

function Paarzeichen({ art, verwitwet, ...props }: { art: Zeichenart; verwitwet?: boolean } & React.SVGProps<SVGSVGElement>) {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 28" className="h-[28px] w-[36px] shrink-0 fill-none stroke-foreground stroke-2" {...props}>
      <rect x="1" y="1" width="34" height="26" rx="13" className="fill-card stroke-baumlinie" strokeDasharray={art === "partner" ? "4 3" : undefined} />
      {verwitwet && art !== "getrennt" ? <g data-verwitwet="">{RINGE_VERWITWET[art]}<path d="M28 8V20.5M24.75 12H31.25" /></g> : RINGE[art]}
    </svg>
  );
}

const PAARWORT = { ehe: "verheiratet", getrennt: "geschieden", partner: "keine Hochzeit eingetragen" };

/** Liegt über den Kästchen, weil die Lücke schmal ist. Ein Klick öffnet Heirat und Scheidung des Paares. `nurLesen`: Das Bild zeigt auch noch nicht Eingetragenes. */
export function Paare({ bild: { linien }, nurLesen, onFokus }: { bild: Baumbild; nurLesen?: boolean; onFokus: (stelle: { x: number; y: number }) => void }) {
  const { baum, gast } = useStand();
  const [offen, setzeOffen] = useState<string>();
  return (
    <>
      {linien.map(({ schluessel, art, zeichen: z }) => {
        if (!z || art === "paar" || art === "kind" || art === "offen") return null;
        const lage = { left: z.x - 18, top: z.y - 14 };
        const familie = baum.familien[z.familieId];
        const zeichen = { art, verwitwet: zeichenVerwitwet(baum, z.familieId, !!gast) };
        if (nurLesen || (gast && !familie)) return <Paarzeichen key={schluessel} {...zeichen} className="pointer-events-none absolute h-[28px] w-[36px] fill-none stroke-foreground stroke-2" style={lage} />;
        // Nur mit Maus: Am Handy soll ein Tippen daneben weiter das Kästchen treffen.
        if (gast) return (
          <Ringschild key={schluessel} familieId={z.familieId}>
            <span data-ringe={z.familieId} className="absolute pointer-coarse:pointer-events-none" style={lage}><Paarzeichen {...zeichen} /></span>
          </Ringschild>
        );
        const wort = familie && istUnverheiratet(familie) ? "nicht verheiratet" : PAARWORT[art];
        return (
          <Ringschild key={schluessel} familieId={z.familieId} aendern>
          <button
            type="button"
            data-ringe={z.familieId}
            style={{ left: z.x - 22, top: z.y - 22 }}
            data-knopf="Partnerschaft"
            aria-label={`Partnerschaft von ${paarname(baum, z.familieId)}: ${wort}`}
            className="absolute flex size-[44px] cursor-pointer items-center justify-center rounded-full outline-none hover:shadow-md focus-visible:ring-4 focus-visible:ring-ring"
            onClick={() => setzeOffen(z.familieId)}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && onFokus(z)}
          >
            <Paarzeichen {...zeichen} />
          </button>
          </Ringschild>
        );
      })}
      {offen && <Echt><PartnerschaftFenster familieId={offen} onZu={() => setzeOffen(undefined)} /></Echt>}
    </>
  );
}

interface ErgaenzenProps {
  bild: Baumbild;
  person: Person;
  richtung: Richtung;
  /** Maß der Kästchen in diesem Bild. */
  mass: { breite: number; hoehe: number };
  onNeu: (bezug: Bezug) => void;
}

/** So weit liegt die Mitte der Knöpfe vor dem Rand: 34 hoch, also außen 23; ab 26 kommen die Linien (`LINIEN_RAND`). */
const AM_RAND = 6;
const HUELLE = "absolute flex -translate-x-1/2 -translate-y-1/2 gap-2 print:hidden";

const alsLage = ({ x, y }: { x: number; y: number }) => ({ left: x, top: y });

function Bildknopf({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn("flex h-11 cursor-pointer items-center gap-1 rounded-full border-2 border-primary bg-card px-3 text-[18px] whitespace-nowrap shadow-sm outline-none hover:bg-accent focus-visible:ring-4 focus-visible:ring-ring", className)}
      {...props}
    />
  );
}

/**
 * „+“ bei der gewählten Person, für alle nach derselben Regel: fehlende Eltern auf der Seite der Vorfahren, auf der
 * anderen je Partnerschaft ein Kind, ohne Partner auch diesen. Stehen mehrere Partner übereinander, gibt es nur einen
 * Knopf, und das Fenster fragt, mit wem; für jeden einer läge auf den Linien.
 */
export function Ergaenzen({ bild, person, richtung, mass, onNeu }: ErgaenzenProps) {
  const { baum, gast, mitbauen } = useStand();
  const kasten = bild.kaesten.find((k) => k.personId === person.id && !k.fehlt);
  if ((gast && !mitbauen) || !kasten) return null;
  const liegend = istLiegend(richtung);
  const eigene = new Map(
    bild.linien.flatMap(({ zeichen: z }) => (z && person.familienIds.includes(z.familieId) ? [[z.familieId, z] as const] : [])),
  );
  const paare = familienVon(baum, person).filter((f) => partnerIn(baum, f, person));
  // Im Gesamtbild sind die Generationen enger beisammen.
  const vorne = mass === KASTEN ? 38 : 32;
  // Nahe der Mitte steht dafür schon ein leeres Feld.
  const eltern = bild.kaesten.some((k) => k.fehlt && k.personId === person.id) ? [] : fehlendeEltern(baum, person);
  const knopf = (bezug: Bezug, text: string, name: string) => (
    <Bildknopf key={text} className="border-dashed" aria-label={name} onClick={() => onNeu(bezug)}>
      <Plus aria-hidden="true" className="size-[18px]" />
      {text}
    </Bildknopf>
  );
  const rand = liegend ? mass.breite / 2 : mass.hoehe / 2;
  // „weitere Vorfahren“ und der Pfeil stehen näher am Kästchen.
  const knopfDarunter = !kasten.spalte && kasten.klappe?.was === "familie" ? 16 : 0;
  const weiter = kasten.weiter ? (liegend ? 215 : 50) : kasten.mehr.some((m) => m.wer === "eltern") ? 14 : 0;
  // Im ganzen Stammbaum laufen dicht vor dem Kästchen fremde Linien vorbei, etwa zu den Eltern des Partners. Dort sitzen
  // die Knöpfe auf dem Rand des Kästchens; liegend auf der Seite, auf der kein Partner anschließt.
  const amRand = mass !== KASTEN;
  const darueber = [...eigene.values()].some((z) => z.y < kasten.y);
  const seite = darueber ? 1 : -1;
  // Zwischen zwei Partnern bleibt in der Mitte Platz für die Linie und ihr Zeichen.
  const beidseits = liegend && darueber && [...eigene.values()].some((z) => z.y > kasten.y);
  // Partner übereinander: In der Spalte sitzen die Knöpfe auf der Naht, darüber gehörten sie zum Partner.
  const mitWem = !!kasten.spalte && eigene.size > 1;
  const inSpalte = (kasten.spalte?.reihe ?? 0) > 0;
  const elternlage = alsLage(inSpalte ? ab(richtung, kasten, -rand)
    : !amRand ? ab(richtung, kasten, -(rand + (liegend ? 62 : 25) + weiter))
    : liegend ? { x: kasten.x, y: kasten.y + seite * (mass.hoehe / 2 + AM_RAND) } : ab(richtung, kasten, -(rand + AM_RAND)));
  return (
    <>
      {eltern.length > 0 && (
        <div data-elternknoepfe="" className={cn(HUELLE, liegend && !amRand && "flex-col", (amRand || inSpalte) && ["*:h-[34px] *:px-2", beidseits ? "gap-10" : "gap-1"])} style={elternlage}>
          {eltern.map((art) => {
            const wer = art === "vater" ? "Vater" : "Mutter";
            return knopf({ person, art }, wer, `${wer} hinzufügen für ${kurzName(person)}`);
          })}
        </div>
      )}
      {/* Liegend ist zwischen den Partnern Platz, sonst steht der Knopf vor den beiden Kästchen, unter Pfeil und Zeichen. */}
      {mitWem && (
        // Rechts neben der Linie, die aus der Mitte kommt, und noch vor den Querlinien.
        <div className={HUELLE} style={{ ...alsLage(ab(richtung, kasten.spalte!.fuss, rand + (amRand ? AM_RAND : 19))), marginLeft: 54 }}>
          {/* Niedriger als die anderen Knöpfe, die Fläche zum Treffen ist aber gleich hoch. */}
          <button
            type="button"
            aria-label={`Kind hinzufügen für ${kurzName(person)}`}
            className="group flex h-11 cursor-pointer items-center outline-none"
            onClick={() => onNeu({ person, art: "kind" })}
          >
            <span className="flex h-[34px] items-center gap-1 rounded-full border-2 border-dashed border-primary bg-card px-2 text-[18px] whitespace-nowrap shadow-sm group-hover:bg-accent group-focus-visible:ring-4 group-focus-visible:ring-ring">
              <Plus aria-hidden="true" className="size-[18px]" />
              Kind
            </span>
          </button>
        </div>
      )}
      {!mitWem && [...eigene].map(([familieId, z]) => (
        <div key={familieId} className={HUELLE} style={alsLage(ab(richtung, z.fuss ?? z, liegend ? 66 : rand + vorne))}>
          {knopf({ person, art: "kind", familieId }, "Kind", `Kind hinzufügen für ${paarname(baum, familieId)}`)}
        </div>
      ))}
      {!eigene.size && (
        <div className={cn(HUELLE, liegend && "flex-col")} style={alsLage(ab(richtung, kasten.spalte?.fuss ?? kasten, rand + (liegend ? (paare.length ? 52 : 78) : vorne) + knopfDarunter))}>
          {knopf({ person, art: "kind" }, "Kind", `Kind hinzufügen für ${kurzName(person)}`)}
          {!paare.length && knopf({ person, art: "partner" }, "Partner/in", `Partner/in hinzufügen für ${kurzName(person)}`)}
        </div>
      )}
    </>
  );
}

const ZU_DEN_VORFAHREN = { runter: ChevronsUp, hoch: ChevronsDown, rechts: ChevronsLeft, links: ChevronsRight };

/** Am Rand des Bildes, wo die Eltern eingetragen oder vorgeschlagen, aber nicht mehr gezeichnet sind. */
export function WeitereVorfahren({ bild, richtung, onAufklappen, onFokus }: { bild: Baumbild; richtung: Richtung; onAufklappen: (k: Kasten) => void; onFokus: (k: Kasten) => void }) {
  const { baum } = useStand();
  const Pfeil = ZU_DEN_VORFAHREN[richtung];
  const text = (k: Kasten) => (elternVon(baum, baum.personen[k.personId]!).length ? "weitere Vorfahren" : "mögliche Vorfahren");
  return weitereVorfahren(bild.kaesten, richtung).map(({ kasten: k, stelle, mitName }) => (
    <div key={k.schluessel} className={HUELLE} style={alsLage(stelle)}>
      <Bildknopf
        aria-label={`${text(k).replace(/^./, (b) => b.toUpperCase())} von ${kurzName(baum.personen[k.personId]!)}`}
        onClick={() => onAufklappen(k)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && onFokus(k)}
      >
        <Pfeil aria-hidden="true" className="size-[20px]" />
        {mitName ? <span className="max-w-[190px] truncate">Vorfahren von {baum.personen[k.personId]!.vorname.split(" ")[0] || kurzName(baum.personen[k.personId]!)}</span> : text(k)}
      </Bildknopf>
    </div>
  ));
}

const FEHLT = { eltern: "Eltern anzeigen", kinder: "Alle Kinder anzeigen", partner: "Partner anzeigen" };

interface EckknopfProps {
  person: Person;
  titel: string;
  /** Mitte des Knopfs. */
  x: number;
  y: number;
  /** Zusatz zur Adresse. */
  frage?: string;
  /** Statt den Stammbaum um diese Person zu öffnen. */
  onKlick?: () => void;
  offen?: boolean;
  onFokus: () => void;
  children: React.ReactNode;
}

/** Kleiner Knopf am Rand eines Kästchens; öffnet den Stammbaum um diese Person. Das Kästchen selbst wählt nur aus. */
function Eckknopf({ person, titel, x, y, frage = "", onKlick, offen, onFokus, children }: EckknopfProps) {
  const navigiere = useNavigate();
  return (
    <button
      type="button"
      data-blende
      title={titel}
      aria-label={`${titel}: ${kurzName(person)}`}
      style={{ left: x - 22, top: y - 22 }}
      className="group absolute flex size-[44px] cursor-pointer items-center justify-center outline-none print:hidden"
      aria-expanded={offen}
      onClick={onKlick ?? (() => void navigiere(`/baum/${person.id}${frage}`))}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && onFokus()}
    >
      <span className="flex size-[30px] items-center justify-center rounded-full border-2 border-primary bg-card shadow-sm group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:ring-4 group-focus-visible:ring-ring">
        {children}
      </span>
    </button>
  );
}

const pfeilNach = ({ x, y }: { x: number; y: number }) => (y < 0 ? ArrowUp : y > 0 ? ArrowDown : x < 0 ? ArrowLeft : ArrowRight);

/** Doppelt, weil dabei etwas aufklappt; der einfache Pfeil rückt jemanden in die Mitte. */
const doppelpfeilNach = ({ x, y }: { x: number; y: number }) => (y < 0 ? ChevronsUp : y > 0 ? ChevronsDown : x < 0 ? ChevronsLeft : ChevronsRight);

/** Pfeile dorthin, wo Eltern, Kinder oder Partner eingetragen, aber nicht gezeichnet sind; sie rücken die Person in die Mitte. */
export function Pfeile({ kaesten, frage, onFokus }: { kaesten: Kasten[]; frage?: string; onFokus: (k: Kasten) => void }) {
  const { baum } = useStand();
  return kaesten.flatMap((k) =>
    k.mehr.map(({ wer, x, y }) => {
      const Pfeil = pfeilNach({ x, y });
      return (
        // 7: Der Knopf sitzt mehr außen als innen, damit er keinen Text verdeckt.
        <Eckknopf key={`${k.schluessel} ${wer}`} person={baum.personen[k.personId]!} titel={FEHLT[wer]} x={k.x + x * (KASTEN.breite / 2 + 7)} y={k.y + y * (KASTEN.hoehe / 2 + 7)} frage={frage} onFokus={() => onFokus(k)}>
          <Pfeil aria-hidden="true" className="size-[19px]" />
        </Eckknopf>
      );
    }),
  );
}

const KLAPPWORT: Record<Klappe, string> = { geschwister: "Geschwister", familie: "Partner und Kinder" };

/** Blendet Geschwister von Vorfahren oder Partner und Kinder von Geschwistern ein und aus, ohne die Mitte zu wechseln. */
export function Klappknoepfe({ kaesten, onKlappe, onFokus }: { kaesten: Kasten[]; onKlappe: (k: Kasten, was: Klappe) => void; onFokus: (k: Kasten) => void }) {
  const { baum } = useStand();
  return kaesten.map((k) => {
    if (!k.klappe) return null;
    const { was, offen, x, y, wohin } = k.klappe;
    const Pfeil = offen ? Minus : doppelpfeilNach(wohin);
    return (
      <Eckknopf
        key={k.schluessel}
        person={baum.personen[k.personId]!}
        titel={`${KLAPPWORT[was]} ${offen ? "ausblenden" : "anzeigen"}`}
        offen={offen}
        x={k.x + x * (KASTEN.breite / 2 + 7)}
        y={k.y + y * (KASTEN.hoehe / 2 + 7)}
        onKlick={() => onKlappe(k, was)}
        onFokus={() => onFokus(k)}
      >
        <Pfeil aria-hidden="true" className="size-[19px]" />
      </Eckknopf>
    );
  });
}

/** Im ganzen Stammbaum sind alle zu sehen, dort führt bei der gewählten Person ein Zeichen in der Ecke zu ihrem Zweig. */
export function Zweigknopf({ kasten: k, person, richtung, onFokus }: { kasten: Kasten; person: Person; richtung: Richtung; onFokus: (k: Kasten) => void }) {
  // Nie auf der Seite der Vorfahren, dort stehen „+ Vater“ und „+ Mutter“.
  const oben = richtung === "hoch" ? -1 : 1;
  return (
    <Eckknopf person={person} titel="Zweig zeigen" x={k.x + KLEINER_KASTEN.breite / 2 - 4} y={k.y + oben * (KLEINER_KASTEN.hoehe / 2 - 4)} onFokus={() => onFokus(k)}>
      <Network aria-hidden="true" className="size-[17px]" />
    </Eckknopf>
  );
}

/**
 * In einem neuen Stammbaum die kurzen Hinweise für den Anfang, sonst ein einzelner:
 * Einmal je Gerät, bis jemand eine Person anklickt oder den Hinweis schließt. Am PC unten rechts neben der Zoomleiste, am
 * Handy an der Seite der Jüngsten: Bei den Ältesten stehen „Vater hinzufügen“ und „Mutter hinzufügen“.
 */
export function Anfangshinweis({ schmal, flach, className }: { schmal?: boolean; flach?: boolean; className?: string }) {
  const { gast, mitbauen } = useStand();
  const richtung = useRichtung();
  const offen = useHinweisOffen();
  const kurze = useKurzhinweise("baum");
  // Bei wenig Höhe eine Zeile unter dem Bild, darin läge der Hinweis über den Kästchen.
  if (flach && kurze) return <Kurzhinweise ansicht="baum" einzeilig className={className} />;
  if (kurze) {
    return (
      <Kurzhinweise
        ansicht="baum"
        className={cn("absolute cursor-default", schmal ? ["inset-x-3", richtung === "hoch" ? "top-3" : "bottom-15"] : "right-3 bottom-17 w-[26rem] max-w-[calc(100%-1.5rem)]", className)}
      />
    );
  }
  if (!offen || (gast && !mitbauen)) return null;
  if (flach) {
    return (
      <p data-dicht="" className={cn("flex items-center rounded-lg border bg-card pl-3 print:hidden", className)}>
        <span className="flex-1">Person anklicken, um Verwandte hinzuzufügen</span>
        <Button variant="ghost" size="icon" className="schlank:h-9" aria-label="Hinweis schließen" onClick={hinweisErledigt}><X /></Button>
      </p>
    );
  }
  return (
    <p className={cn(
      "pointer-events-none absolute flex w-max items-center gap-1 rounded-xl border border-input bg-card py-1 pl-4 shadow-md print:hidden",
      schmal
        ? ["left-1/2 max-w-[calc(100%-1.5rem)] -translate-x-1/2", richtung === "hoch" ? "top-3" : "bottom-15"]
        : "right-3 bottom-3 max-w-[calc(100%-20.5rem)] leading-snug max-xl:bottom-17 max-xl:max-w-[calc(100%-1.5rem)]",
      className,
    )}>
      Person {schmal ? "antippen" : "anklicken"}, um Verwandte hinzuzufügen
      <Button variant="ghost" size="icon" className="pointer-events-auto shrink-0" aria-label="Hinweis schließen" onClick={hinweisErledigt}><X /></Button>
    </p>
  );
}

const SEITENTEXT: Record<Elternseite, string> = { vater: "Seite des Vaters", mutter: "Seite der Mutter", beide: "über beide Seiten verwandt" };
const PFEILTEXT = { eltern: "hier geht es zu den Eltern", kinder: "hier geht es zu den Kindern", partner: "hier geht es zum Partner" };
const PAARTEXT = { ehe: "verheiratet", partner: "keine Hochzeit eingetragen", getrennt: "geschieden" };

/** Wer ausgewählt ist, gefüllt wie das Kästchen dieser Person im Bild; führt zur Personenseite. `text`: kürzer, wo es eng ist. */
export function Ausgangsperson({ person, text, className }: { person: Person; text?: string; className?: string }) {
  return (
    // `relative`: Der volle Name fürs Vorlesen ragte sonst unsichtbar über den Rand und ließe die Seite seitlich rollen.
    <Link
      to={`/person/${person.id}`}
      title={`Zur Personenseite von ${kurzName(person)}`}
      className={cn("relative inline-flex min-h-11 items-center gap-1 rounded-lg bg-primary pr-1.5 pl-3 font-semibold text-primary-foreground outline-none hover:bg-primary/85 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 schlank:min-h-9 print:min-h-0 print:bg-transparent print:p-0 print:text-foreground", className)}
    >
      <span className="min-w-0 truncate">{text ? <><span aria-hidden="true" className="print:hidden">{text}</span><span className="sr-only print:not-sr-only">{kurzName(person)}</span></> : kurzName(person)}</span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 print:hidden" />
    </Link>
  );
}

interface LegendeProps {
  /** Von ihr gehen die Farben aus. */
  person: Person;
  seiten: ReadonlyMap<string, Elternseite>;
  bild: Baumbild;
  baum: Stammbaum;
  uebrige?: boolean;
  pfeile?: Kasten[];
}

/** Erklärt Farben, Linien und gedämpfte Kästchen, aber nur, was im Bild vorkommt. `uebrige`: auch das Grau des Überblicks, `pfeile`: auch die an diesen Kästchen. */
export function Legende({ person, seiten, bild, baum, uebrige, pfeile = [] }: LegendeProps) {
  const { gast } = useStand();
  const da = new Set(bild.kaesten.flatMap((k) => seiten.get(k.personId) ?? []));
  const arten = new Set(bild.linien.map((l) => l.art));
  const verstorben = bild.kaesten.some((k) => !k.fehlt && istVerstorben(baum.personen[k.personId]!));
  const paare = (["ehe", "partner", "getrennt"] as const).filter((a) => arten.has(a));
  const verwitwet = (["ehe", "partner"] as const).find((a) => bild.linien.some((l) => l.art === a && l.zeichen && zeichenVerwitwet(baum, l.zeichen.familieId, !!gast)));
  // Die Partner können links und rechts fehlen; ein Pfeil genügt zur Erklärung.
  const wohin = (["eltern", "kinder", "partner"] as const).flatMap((wer) => pfeile.flatMap((k) => k.mehr).find((m) => m.wer === wer) ?? []);
  const klappen = (["geschwister", "familie"] as const).flatMap((was) => bild.kaesten.find((k) => k.klappe?.was === was)?.klappe ?? []);
  const zeile = "flex items-center gap-2";
  return (
    <ul aria-label="Zeichenerklärung" className="flex flex-wrap gap-x-4 gap-y-1.5 leading-tight">
      <li className={zeile}><span aria-hidden="true" className="h-5 w-8 rounded-md bg-primary" />ausgewählt</li>
      <li className={zeile}><span aria-hidden="true" className={cn("h-5 w-8 rounded-sm border-2", geschlechtsfarbe("m"))} />Mann</li>
      <li className={zeile}><span aria-hidden="true" className={cn("h-5 w-8 rounded-full border-2", geschlechtsfarbe("w"))} />Frau</li>
      {da.size > 0 && <li>Von <strong>{kurzName(person)}</strong> aus:</li>}
      {(["vater", "mutter", "beide"] as const).filter((s) => da.has(s)).map((s) => (
        <li key={s} className={zeile}>
          <span aria-hidden="true" className={cn("h-5 w-8 rounded-md border border-baumlinie bg-card", RAND[s])} />
          {SEITENTEXT[s]}
        </li>
      ))}
      {uebrige && da.size > 0 && (
        <li className={zeile}>
          <span aria-hidden="true" className="h-3 w-6 bg-baumlinie/60" />
          alle anderen
        </li>
      )}
      {paare.map((art) => (
        <li key={art} className={zeile}>
          <span aria-hidden="true" className="flex items-center">
            <Musterlinie art={art} /><Paarzeichen art={art} /><Musterlinie art={art} />
          </span>
          {PAARTEXT[art]}
        </li>
      ))}
      {verwitwet && (
        <li className={zeile}>
          <Paarzeichen art={verwitwet} verwitwet />
          einer der beiden verstorben
        </li>
      )}
      {bild.linien.some((l) => l.gestrichelt) && (
        <li className={zeile}>
          <svg aria-hidden="true" viewBox="0 0 32 10" className="h-[10px] w-[32px] fill-none stroke-baumlinie"><Strich art="kind" gestrichelt d="M0,5H32" /></svg>
          Stief-, Adoptiv- oder Pflegeeltern
        </li>
      )}
      {verstorben && (
        <li className={zeile}>
          <span aria-hidden="true" className={cn("flex h-5 w-8 items-center justify-center rounded-md border-2 leading-none", geschlechtsfarbe("m", true))}>†</span>
          verstorben
        </li>
      )}
      {bild.kaesten.some((k) => k.doppelt) && (
        <li className={zeile}>
          <Doppelzeichen />
          steht zweimal da{bild.kaesten.some((k) => k.doppelt?.hier === "partner") && ", bei den Eltern und beim Partner"}
        </li>
      )}
      {klappen.map(({ was, wohin: nach }) => {
        const Pfeil = doppelpfeilNach(nach);
        return (
          // Gedruckt fehlen die Knöpfe, und jede Zeile mehr drängt das Bild auf eine zweite Seite.
          <li key={was} className={cn(zeile, "print:hidden")}>
            <span aria-hidden="true" className="flex w-8 justify-center">
              <span className="flex size-6 items-center justify-center rounded-full border-2 border-primary bg-card"><Pfeil className="size-4" /></span>
            </span>
            {KLAPPWORT[was]} ein- und ausblenden
          </li>
        );
      })}
      {wohin.map((m) => {
        const Pfeil = pfeilNach(m);
        return (
          <li key={m.wer} className={cn(zeile, "print:hidden")}>
            <span aria-hidden="true" className="flex w-8 justify-center">
              <span className="flex size-6 items-center justify-center rounded-full border-2 border-primary bg-card"><Pfeil className="size-4" /></span>
            </span>
            {PFEILTEXT[m.wer]}
          </li>
        );
      })}
    </ul>
  );
}

const Musterlinie = ({ art }: { art: Zeichenart }) => (
  <svg viewBox="0 0 16 10" className="h-[10px] w-[16px] fill-none stroke-baumlinie"><Strich art={art} d="M0,5H16" grund="var(--background)" /></svg>
);

type Zoom = Pick<ReturnType<typeof useAusschnitt>, "vergroessere" | "passeEin">;

/** Größer, kleiner, zurück zum Anfang. `daneben`: als Spalte neben dem Bild, damit niemand darunter liegt. */
export function Zoomleiste({ vergroessere, passeEin, daneben }: Zoom & { daneben?: boolean }) {
  return (
    <div className={cn("flex cursor-default overflow-hidden rounded-xl border border-input bg-card shadow-sm *:focus-visible:ring-inset *:focus-visible:ring-offset-0 print:hidden", daneben ? "shrink-0 flex-col self-end" : "absolute bottom-3 left-3")}>
      <Button variant="ghost" size="icon" className="rounded-none" aria-label="Verkleinern" onClick={() => vergroessere(1 / 1.25)}><Minus /></Button>
      <Button variant="ghost" size="icon" className="rounded-none" aria-label="Vergrößern" onClick={() => vergroessere(1.25)}><Plus /></Button>
      <Button variant="ghost" className={cn("rounded-none border-border", daneben ? "border-t px-0" : "border-l px-4")} aria-label="Ansicht zurücksetzen" title="Ansicht zurücksetzen" onClick={passeEin}>
        <RotateCcw aria-hidden="true" />
        <span className="flach:hidden">Ansicht zurücksetzen</span>
      </Button>
    </div>
  );
}

/** Ocker links für die Seite des Vaters, Violett rechts für die der Mutter, Petrol auf beiden: auch ohne Farben zu unterscheiden. */
const RAND = { vater: "border-l-8 border-vaterseite", mutter: "border-r-8 border-mutterseite", beide: "border-x-8 border-beideseiten" };

interface KaestchenProps {
  kasten: Kasten;
  person: Person;
  seite?: Elternseite;
  /** Für das Gesamtbild, in dem Hunderte Kästchen stehen. */
  klein?: boolean;
  /** Am Handy steht der Wohnort nur auf der Personenkarte. */
  ohneWohnort?: boolean;
  /** Als einzige gefüllt, damit sie sofort auffällt. */
  gewaehlt: boolean;
  /** Vorgeschlagen, noch nicht übernommen, mit dem Text dazu. */
  offen?: string;
  /** Beim Durchsehen: Diese Person käme neu dazu. */
  neu?: boolean;
  /** Von der Suche gefunden: deutlicher als gewählt, denn der Blick muss sie erst finden. */
  gefunden?: boolean;
  /** Im leeren Feld: wer es laut Recherche sein könnte. */
  vorschlag?: Lueckenvorschlag;
  onKlick: () => void;
  onFokus: () => void;
}

export function Kaestchen({ kasten, person, seite, klein, ohneWohnort, gewaehlt, offen, neu, gefunden, vorschlag, onKlick, onFokus }: KaestchenProps) {
  const { breite, hoehe } = klein ? KLEINER_KASTEN : KASTEN;
  const lage = { left: kasten.x - breite / 2, top: kasten.y - hoehe / 2, width: breite, height: hoehe };
  // Im Gesamtbild wären die Fotos zu klein, um jemanden zu erkennen.
  const foto = useFoto(klein || kasten.fehlt ? undefined : hauptfoto(person));
  const wohnort = ohneWohnort || kasten.fehlt ? undefined : letzterWohnort(person);
  const beiTastatur = (e: React.FocusEvent) => e.currentTarget.matches(":focus-visible") && onFokus();
  if (kasten.fehlt && vorschlag) {
    return (
      <button
        type="button"
        style={lage}
        onClick={onKlick}
        onFocus={beiTastatur}
        className={cn("absolute flex cursor-pointer flex-col items-center justify-center border-[3px] border-dashed border-primary bg-card px-1 text-center text-[18px] leading-[1.15] outline-none hover:bg-accent focus-visible:ring-4 focus-visible:ring-ring print:border-baumlinie", kasten.fehlt === "mutter" ? "rounded-[1.6rem]" : "rounded-md")}
      >
        {/* Ungeprüftes kommt nicht aufs Papier, dort bleibt das Feld leer. */}
        <Vorschlagsinhalt person={person} vorschlag={vorschlag} className="text-[20.25px] leading-[1.15] line-clamp-2" />
      </button>
    );
  }
  if (kasten.fehlt) {
    const wer = kasten.fehlt === "vater" ? "Vater" : "Mutter";
    return (
      <button
        type="button"
        style={lage}
        onClick={onKlick}
        onFocus={beiTastatur}
        aria-label={`${wer} hinzufügen für ${vollerName(person)}`}
        className={cn("absolute flex cursor-pointer flex-col items-center justify-center border-2 border-dashed border-baumlinie bg-baumflaeche text-[18px] leading-tight outline-none hover:bg-card focus-visible:ring-4 focus-visible:ring-ring", kasten.fehlt === "mutter" ? "rounded-[1.6rem]" : "rounded-xl")}
      >
        <Plus aria-hidden="true" className="size-[22px]" />
        {wer} hinzufügen
      </button>
    );
  }
  return (
    <button
      type="button"
      style={lage}
      data-person={kasten.schluessel}
      onClick={onKlick}
      onFocus={beiTastatur}
      aria-pressed={gewaehlt}
      className={cn(
        "absolute flex cursor-pointer items-center justify-center gap-1 border-2 text-center text-[18px] leading-tight shadow-sm outline-none hover:shadow-md focus-visible:ring-4 focus-visible:ring-ring",
        klein ? "px-[7px]" : foto ? "px-[4px]" : "px-[9px]",
        geschlechtsfarbe(person.geschlecht, istVerstorben(person)),
        person.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-md",
        offen && "border-dashed border-baumlinie bg-baumflaeche shadow-none",
        neu && "border-4 border-neues-rand bg-neues",
        gewaehlt && "border-4 border-primary bg-primary text-primary-foreground",
        gefunden && "z-10 outline-[6px] outline-offset-[6px] outline-primary outline-dashed",
      )}
    >
      {seite && <span aria-hidden="true" className={cn("pointer-events-none absolute -inset-0.5 rounded-[inherit]", RAND[seite])} />}
      {foto && <img src={foto} alt="" draggable={false} className="bildnis h-[72px] w-[45px] shrink-0 rounded-md object-cover object-[50%_25%]" />}
      <span className="flex min-w-0 flex-col items-center">
        <span className={cn("line-clamp-2 font-serif text-[20.25px] leading-[1.15] font-semibold", foto && "max-w-full text-[18px] leading-[1.15] wrap-break-word hyphens-auto")}>{kurzName(person)}</span>
        <span className="mt-0.5 leading-[1.15]">
          {kastenzeile(person).split(" · ").map((teil, i, alle) => (
            <Fragment key={teil}>
              {i > 0 && " "}
              <span className="whitespace-nowrap">{teil}{i < alle.length - 1 && " ·"}</span>
            </Fragment>
          ))}
        </span>
        {offen && <span className={cn("mt-0.5 leading-[1.15]", klein && "text-[16px]")}>{offen}</span>}
        {wohnort && (
          <span className="mt-0.5 flex max-w-full items-center gap-[3px] leading-[1.2]">
            <House aria-hidden="true" className="size-[15px] shrink-0" />
            <span className="sr-only">Wohnort: </span>
            <span className="truncate">{wohnort}</span>
          </span>
        )}
        {neu && <span className="sr-only">, neu</span>}
        {seite && <span className="sr-only">, {SEITENTEXT[seite]}</span>}
        {gefunden && <span className="sr-only">, gefunden</span>}
      </span>
    </button>
  );
}

/** Kästchen fürs Poster: ohne Wohnort und heutiges Alter, denn es hängt offen an der Wand und das Alter wäre bald falsch. */
export function Posterkasten({ kasten: { x, y, doppelt }, person }: { kasten: Kasten; person: Person }) {
  const { breite, hoehe } = KLEINER_KASTEN;
  const foto = useFoto(hauptfoto(person));
  return (
    <div
      style={{ left: x - breite / 2, top: y - hoehe / 2, width: breite, height: hoehe }}
      className={cn(
        "absolute flex items-center justify-center gap-1 border-2 text-center text-[18px] leading-tight",
        foto ? "px-[4px]" : "px-[7px]",
        geschlechtsfarbe(person.geschlecht, istVerstorben(person)),
        person.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-md",
      )}
    >
      {foto && <img src={foto} alt="" className="h-[84px] w-[53px] shrink-0 rounded-md object-cover object-[50%_25%]" />}
      <span className="flex min-w-0 flex-col items-center">
        <span className={cn("line-clamp-3 font-serif text-[20.25px] leading-[1.15] font-semibold wrap-break-word hyphens-auto", foto && "max-w-full text-[18px]")}>{kurzName(person)}</span>
        <span className="mt-0.5">{lebensjahre(person)}</span>
      </span>
      {doppelt && <Doppelzeichen className="absolute" style={{ right: -14, top: -12 }} />}
    </div>
  );
}

export function Posterpaare({ linien, baum }: { linien: Linie[]; baum: Stammbaum }) {
  const { gast } = useStand();
  return linien.map(
    ({ schluessel, art, zeichen: z }) =>
      z && art in RINGE && <Paarzeichen key={schluessel} art={art as Zeichenart} verwitwet={zeichenVerwitwet(baum, z.familieId, !!gast)} className="absolute h-[28px] w-[36px] fill-none stroke-foreground stroke-2" style={{ left: z.x - 18, top: z.y - 14 }} />,
  );
}

const ZWEITE_STELLE = { eltern: "bei den Eltern", partner: "beim Partner" };

/** Nach Familien getrennt stehen Eingeheiratete zweimal da; ein Klick springt zur anderen Stelle. */
export function Doppelt({ bild: { kaesten }, onSprung, onFokus }: { bild: Baumbild; onSprung: (k: Kasten) => void; onFokus: (k: Kasten) => void }) {
  const { baum } = useStand();
  const nach = new Map(kaesten.map((k) => [k.schluessel, k]));
  return kaesten.map((k) => {
    const andere = nach.get(k.doppelt?.andere ?? "");
    if (!andere) return null;
    const wo = `2× im Bild, zur Stelle ${ZWEITE_STELLE[andere.doppelt!.hier]}`;
    return (
      <button
        key={k.schluessel}
        type="button"
        data-doppelt={k.schluessel}
        title={wo}
        aria-label={`${wo}: ${kurzName(baum.personen[k.personId]!)}`}
        style={{ left: k.x + KLEINER_KASTEN.breite / 2 - 26, top: k.y - KLEINER_KASTEN.hoehe / 2 - 18 }}
        className="group absolute z-10 flex size-[44px] cursor-pointer items-center justify-center outline-none print:hidden"
        onClick={() => onSprung(andere)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && onFokus(k)}
      >
        <Doppelzeichen className="group-hover:bg-accent group-focus-visible:ring-4 group-focus-visible:ring-ring" />
      </button>
    );
  });
}

function Doppelzeichen({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <span aria-hidden="true" style={style} className={cn("flex h-[28px] w-[36px] items-center justify-center rounded-full border-2 border-primary bg-card text-[18px] leading-none font-semibold text-foreground", className)}>2×</span>;
}

/** Klein zu sehen, aber mit dem Finger gut zu treffen: Rund um den Kreis zählt noch ein Rand mit. */
function Rundknopf({ children, ...props }: React.ComponentProps<"button">) {
  return (
    <button type="button" className="group size-11 shrink-0 cursor-pointer rounded-full p-1 outline-none print:hidden" {...props}>
      <span className="flex size-full items-center justify-center rounded-full border border-input bg-card shadow-md group-focus-visible:ring-[3px] group-focus-visible:ring-ring [&_svg]:size-5">
        {children}
      </span>
    </button>
  );
}

/** So viel bleibt zu Beginn unter dem Bild für die Reihe mit Knöpfen frei. */
export const KNOPFREIHE = 60;

/** Am Handy in einer Reihe am unteren Rand; daneben und darüber bleibt das Bild frei. */
export function Zoomknoepfe({ vergroessere, passeEin }: Zoom) {
  return (
    <div className="absolute right-2 bottom-2 flex">
      <Rundknopf aria-label="Verkleinern" onClick={() => vergroessere(1 / 1.25)}><Minus /></Rundknopf>
      <Rundknopf aria-label="Vergrößern" onClick={() => vergroessere(1.25)}><Plus /></Rundknopf>
      <Rundknopf aria-label="Ansicht zurücksetzen" onClick={passeEin}><RotateCcw /></Rundknopf>
    </div>
  );
}

interface DetailsProps {
  person: Person;
  istMitte: boolean;
  /** Zusatz zur Adresse, wenn die Person in die Mitte rückt. */
  frage?: string;
  /** Beschriftung der Schaltfläche, die den Stammbaum dieser Person öffnet. */
  oeffnen?: string;
  /** Am Handy verdecken die Details das „+“ im Bild, daher steht es dort hier. */
  onNeu: (bezug: Bezug) => void;
  onZu: () => void;
}

export function Details({ person, istMitte, oeffnen = "In die Mitte stellen", frage = "", onNeu, onZu }: DetailsProps) {
  const { baum, gast, mitbauen } = useStand();
  const navigiere = useNavigate();
  const andere = andereNamen(person);
  const hatPartner = partnerwort(baum, person) !== PARTNERWORT;
  const partnerknopf = <Button variant="outline" className="border-input bg-card" onClick={() => onNeu({ person, art: "partner" })}><Plus aria-hidden="true" />{partnerwort(baum, person)}</Button>;
  const leiste = useRef<HTMLElement>(null);
  useEffect(() => {
    // Der Blick ist beim Kästchen im Bild. Ein kurzes, sanftes Aufleuchten zeigt, dass hier jetzt jemand anderer steht.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    leiste.current?.animate?.([{ backgroundColor: "var(--accent)", boxShadow: "inset 0 0 0 3px var(--primary)" }, { backgroundColor: "var(--card)", boxShadow: "inset 0 0 0 3px transparent" }], { duration: 900, easing: "ease-out" });
  }, [person.id]);
  return (
    <aside
      ref={leiste}
      aria-label={`Details zu ${vollerName(person)}`}
      className="overflow-y-auto border-t bg-card p-5 flach:mt-2 flach:border-t flach:rounded-tl-xl flach:p-4 print:hidden max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[var(--details-unten,calc(4rem+env(safe-area-inset-bottom)))] max-lg:z-10 max-lg:max-h-[48dvh] max-lg:rounded-t-2xl max-lg:shadow-[0_-6px_24px_rgb(0_0_0/0.15)] lg:w-[min(22rem,28vw)] lg:shrink-0 lg:border-t-0 lg:border-l"
    >
      <div className="flex items-start gap-3">
        <Bildnis person={person} groesse="mittel" />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl leading-tight font-semibold wrap-break-word">{vollerName(person)}</h2>
          {andere.length > 0 && <p className="font-serif text-muted-foreground italic">{andere.join(" · ")}</p>}
        </div>
        <Button variant="ghost" size="icon" className="-mt-2 -mr-2" aria-label="Details schließen" onClick={onZu}><X /></Button>
      </div>
      <div className="mt-3 leading-relaxed">
        <p>{lebenszeile(person, "geburt")}</p>
        <p>{lebenszeile(person, "tod")}</p>
        <p className="text-muted-foreground">{alterText(person)}</p>
      </div>
      <EigeneBeitraege person={person} className="mt-3" />
      <div className="my-4 grid gap-2">
        <div className="flex flex-wrap gap-2 *:flex-1">
          <Button asChild><Link to={`/person/${person.id}`}><UserRound aria-hidden="true" />Personenseite</Link></Button>
          {!gast && (
            <Button asChild variant="outline" className="border-input bg-card max-lg:hidden">
              <Link to={`/person/${person.id}/bearbeiten`}><Pencil aria-hidden="true" />Bearbeiten</Link>
            </Button>
          )}
        </div>
        <Datenluecken person={person} />
        {(!gast || mitbauen) && (
          <div className="flex flex-wrap gap-2 *:flex-1 lg:hidden">
            {fehlendeEltern(baum, person).map((art) => (
              <Button key={art} variant="outline" className="border-input bg-card" onClick={() => onNeu({ person, art })}><Plus aria-hidden="true" />{art === "vater" ? "Vater" : "Mutter"}</Button>
            ))}
            <Button variant="outline" className="border-input bg-card" onClick={() => onNeu({ person, art: "kind" })}><Plus aria-hidden="true" />Kind</Button>
            {!hatPartner && partnerknopf}
          </div>
        )}
        {/* Im Bild steht dafür nichts, dort wäre neben dem Paar kein Platz. */}
        {(!gast || mitbauen) && hatPartner && partnerknopf}
        {/* Nur hier und nicht als weiteres „+“ im Bild, das bleibt ruhig. */}
        {(!gast || mitbauen?.fuelle) && !person.elternNichtHier && (
          <Button variant="outline" className="border-input bg-card" onClick={() => (mitbauen?.fuelle ? mitbauen.fuelle({ person, art: "geschwister" }) : onNeu(geschwisterBezug(baum, person)))}><Plus aria-hidden="true" />Geschwister</Button>
        )}
        {!istMitte && (
          <Button variant="outline" className="border-input bg-card" onClick={() => void navigiere(`/baum/${person.id}${frage}`)}>
            <LocateFixed aria-hidden="true" />
            {oeffnen}
          </Button>
        )}
      </div>
      {person.notiz && <p className="mb-5 line-clamp-5 font-serif max-lg:hidden leading-relaxed">{person.notiz}</p>}
      <Angehoerige person={person} kompakt />
    </aside>
  );
}
