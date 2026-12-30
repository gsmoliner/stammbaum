import { Printer } from "lucide-react";
import { useMemo, type CSSProperties, type ReactNode } from "react";
import { Navigate } from "react-router";
import { Elternschilder, Linien, Posterkasten, Posterpaare } from "@/components/Baumteile";
import { Elternwahl } from "@/components/Elternwahl";
import { Getrenntwahl } from "@/components/Getrenntwahl";
import { Personenwahl } from "@/components/Personenwahl";
import { Partnerwahl } from "@/components/Partnerwahl";
import { Richtungswahl } from "@/components/Richtungswahl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useBaumsicht } from "@/lib/baumsicht";
import { useGetrennt, useUebereinander } from "@/lib/geraeteschalter";
import { useRichtung } from "@/lib/richtung";
import { kurzName } from "@/model/abfragen";
import type { Baumbild } from "@/model/baumlayout";
import { berechneGesamtbild, KLEINER_KASTEN } from "@/model/gesamtlayout";
import { alsEinBlatt, KLEBERAND, LAENGSTE_SEITE, posterstelle, RAND, teileAuf, type Blatt, type Papier, type Poster } from "@/model/poster";
import { titelVon } from "@/model/titel";
import type { Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { ohneVerborgene } from "@/model/verborgen";
import { nurVorfahren, schneideZu } from "@/model/zweig";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

const UMFANG = { alle: "Ganzer Stammbaum", vorfahren: "Nur die Vorfahren", nachkommen: "Nur die Nachkommen", beide: "Vorfahren und Nachkommen" };
type Umfang = keyof typeof UMFANG;
const FORMAT: Record<Papier | "rolle", string> = { a4: "A4-Blätter", a3: "A3-Blätter", rolle: "Ein großes Blatt (Copyshop)" };
const SCHRIFT = { 6: "Klein", 8: "Mittel", 11: "Groß", 16: "Sehr groß" };

const meter = (mm: number) => (mm / 1000).toLocaleString("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function waehleAus(baum: Stammbaum, umfang: Umfang, personId: string): Stammbaum {
  if (umfang === "alle") return baum;
  if (umfang === "vorfahren") return nurVorfahren(baum, personId);
  return schneideZu(baum, { personId, vorfahren: umfang === "beide" });
}

/** Stammbaum für die Wand: auf Blätter zum Zusammenkleben oder als eine große Seite. */
export function Posterdruck() {
  const { gast } = useStand();
  const ganzer = useBaumsicht();
  const baum = useMemo(() => ohneVerborgene(ganzer), [ganzer]);
  const richtung = useRichtung();
  const getrennt = useGetrennt();
  const uebereinander = useUebereinander();
  const [umfang, setzeUmfang] = useGemerkt<Umfang>("umfang", "alle");
  const [gewaehlt, setzeGewaehlt] = useGemerkt("person", startpersonId(baum) ?? "");
  const [format, setzeFormat] = useGemerkt<Papier | "rolle">("format", "a4");
  const [punkt, setzePunkt] = useGemerkt("schrift", 8);
  const personId = gewaehlt in baum.personen ? gewaehlt : (startpersonId(baum) ?? "");
  const person = baum.personen[personId];

  const zweig = useMemo(() => waehleAus(baum, umfang, personId), [baum, umfang, personId]);
  const bild = useMemo(() => berechneGesamtbild(zweig, personId, !!gast, richtung, getrennt, uebereinander), [zweig, personId, gast, richtung, getrennt, uebereinander]);
  const poster = useMemo(() => (format === "rolle" ? alsEinBlatt(bild, punkt) : teileAuf(bild, punkt, format)), [bild, punkt, format]);
  if (!person) return <Navigate to="/" replace />;

  const anzahl = poster.blaetter.length;
  const personen = Object.keys(zweig.personen).length;
  const zuLang = format === "rolle" && Math.max(poster.seite.breite, poster.seite.hoehe) > LAENGSTE_SEITE;
  const { breite, hoehe } = poster.seite;
  return (
    <div className="poster mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5 print:m-0 print:max-w-none print:p-0">
      <style>{`@page poster { size: ${breite}mm ${hoehe}mm; margin: 0; }`}</style>
      <div className="print:hidden">
        <h1 className="text-3xl font-semibold sm:text-4xl">Als Poster drucken</h1>
        <p className="mt-2 text-lg">Der Stammbaum für die Wand, mit Namen, Lebensjahren und kleinen Fotos.</p>
        <div className="mt-6 flex flex-wrap items-end gap-4">
          <Feld id="umfang" name="Was soll darauf?">
            <NativeSelect id="umfang" value={umfang} onChange={(e) => setzeUmfang(e.target.value as Umfang)}>
              {Object.entries(UMFANG).map(([wert, text]) => <NativeSelectOption key={wert} value={wert}>{text}</NativeSelectOption>)}
            </NativeSelect>
          </Feld>
          {umfang !== "alle" && (
            <div>
              <p className="mb-2 font-semibold">von {kurzName(person)}</p>
              <Personenwahl ohne={[personId]} onWahl={(p) => setzeGewaehlt(p.id)} />
            </div>
          )}
          <Feld id="format" name="Papier">
            <NativeSelect id="format" value={format} onChange={(e) => setzeFormat(e.target.value as Papier | "rolle")}>
              {Object.entries(FORMAT).map(([wert, text]) => <NativeSelectOption key={wert} value={wert}>{text}</NativeSelectOption>)}
            </NativeSelect>
          </Feld>
          <Feld id="schrift" name="Schrift">
            <NativeSelect id="schrift" value={punkt} onChange={(e) => setzePunkt(Number(e.target.value))}>
              {Object.entries(SCHRIFT).map(([wert, text]) => <NativeSelectOption key={wert} value={wert}>{text}</NativeSelectOption>)}
            </NativeSelect>
          </Feld>
          <Richtungswahl className="grid justify-items-start" />
          <Getrenntwahl />
          <Partnerwahl />
          <Elternwahl />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border bg-card p-4">
          <div role="status" className="min-w-[min(14rem,100%)] flex-1 text-lg">
            <p className="font-semibold">
              {format === "rolle" ? "1 großes Blatt" : `${anzahl === 1 ? "1 Blatt" : `${anzahl} Blätter`} ${format.toUpperCase()}${anzahl > 1 ? " und ein Plan" : ""}`}
              {" · "}{meter(poster.breite)} × {meter(poster.hoehe)} m
            </p>
            <p className="text-muted-foreground">{personen === 1 ? "1 Person" : `${personen} Personen`}</p>
          </div>
          <Button size="lg" disabled={zuLang} onClick={() => window.print()}><Printer aria-hidden="true" />Drucken oder als PDF</Button>
        </div>
        {zuLang && <p role="alert" className="mt-3 font-medium text-destructive">Eine einzelne Seite kann höchstens {LAENGSTE_SEITE / 1000} m lang sein. Bitte eine kleinere Schrift oder einen kleineren Teil wählen.</p>}
        <ul className="mt-4 list-disc space-y-1 pl-6">
          <li>Im Druckfenster <strong>„Tatsächliche Größe“ oder Skalierung 100 %</strong> einstellen und keine Kopf- und Fußzeilen, sonst passen die Blätter nicht aneinander.</li>
          <li>Für eine PDF-Datei dort als Drucker „Als PDF speichern“ wählen.{format === "rolle" && " Der Copyshop druckt sie auf Rollenpapier."}</li>
        </ul>
        {baum !== ganzer && <p className="mt-3 font-medium">Personen, die du für Gäste ausgeblendet hast, fehlen auch hier.</p>}
        <h2 className="mt-8 mb-3 text-2xl font-semibold">{format === "rolle" ? "Vorschau" : "Plan"}</h2>
        <div className="overflow-hidden rounded-xl border bg-white p-3">
          <Plan bild={bild} poster={poster} className="max-h-[70vh] w-full" />
        </div>
      </div>

      <div className="hidden print:block" data-farben="hell">
        {!zuLang && format !== "rolle" && anzahl > 1 && <Planblatt bild={bild} poster={poster} titel={titelVon(zweig)} />}
        {!zuLang && poster.blaetter.map((b) => <Posterblatt key={`${b.reihe}/${b.spalte}`} blatt={b} poster={poster} bild={bild} baum={zweig} />)}
      </div>
    </div>
  );
}

function Feld({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return <div className="grid gap-2"><Label htmlFor={id} className="text-base">{name}</Label>{children}</div>;
}

const mm = (wert: number) => `${wert}mm`;

/**
 * Einen Hauch niedriger als das Papier, damit durch Runden keine leere Seite dazukommt. Dazu gehört `contain-strict`:
 * Ohne das hält Chrome das ganze Bild für den Seiteninhalt und verkleinert alles, obwohl es abgeschnitten ist.
 */
const seitenmass = ({ seite }: Poster): CSSProperties => ({ width: mm(seite.breite), height: mm(seite.hoehe - 0.2) });

function Posterblatt({ blatt, poster, bild, baum }: { blatt: Blatt; poster: Poster; bild: Baumbild; baum: Stammbaum }) {
  const { nutzbar, seite } = poster;
  const nullpunkt = posterstelle(bild, poster.mm, 0, 0);
  const anleitung = [blatt.links && "links", blatt.oben && "oben"].filter(Boolean).join(" und ");
  return (
    <section className="relative overflow-hidden contain-strict bg-white text-black not-last:break-after-page" style={seitenmass(poster)}>
      <div className="absolute overflow-hidden" style={{ left: mm(RAND), top: mm(RAND), width: mm(nutzbar.breite), height: mm(nutzbar.hoehe) }}>
        <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `translate(${mm(nullpunkt.x - blatt.x)}, ${mm(nullpunkt.y - blatt.y)}) scale(${(poster.mm * 96) / 25.4})` }}>
          <Linien bild={{ rahmen: bild.rahmen, linien: blatt.linien }} grund="white" />
          {blatt.kaesten.map((k) => <Posterkasten key={k.schluessel} kasten={k} person={baum.personen[k.personId]!} />)}
          <Elternschilder linien={blatt.linien} />
          <Posterpaare linien={blatt.linien} baum={baum} />
        </div>
      </div>
      {blatt.links && <div className="absolute inset-y-[4mm] border-l border-dashed border-neutral-500" style={{ left: mm(RAND) }} />}
      {blatt.oben && <div className="absolute inset-x-[4mm] border-t border-dashed border-neutral-500" style={{ top: mm(RAND) }} />}
      {poster.blaetter.length > 1 && (
        <p className="absolute right-[10mm] left-[12mm] font-sans text-[8pt] leading-none" style={{ top: mm(seite.hoehe - 8) }}>
          <strong>Reihe {blatt.reihe}, Blatt {blatt.spalte}</strong>
          {anleitung && ` · ${anleitung} an der gestrichelten Linie abschneiden, dann überlappend aufkleben`}
        </p>
      )}
    </section>
  );
}

function Planblatt({ bild, poster, titel }: { bild: Baumbild; poster: Poster; titel: string }) {
  return (
    <section className="flex flex-col gap-[4mm] overflow-hidden contain-strict bg-white p-[12mm] font-sans text-[11pt] leading-snug text-black break-after-page" style={seitenmass(poster)}>
      <h2 className="font-serif text-[20pt] leading-tight font-semibold">Plan: {titel}</h2>
      <p>{poster.blaetter.length} Blätter, fertig {meter(poster.breite)} × {meter(poster.hoehe)} m. „2/5“ heißt Reihe 2, Blatt 5; die Nummer steht unten auf jedem Blatt. Stellen ohne Nummer bleiben leer, dafür gibt es kein Blatt.</p>
      <div className="min-h-0 flex-1"><Plan bild={bild} poster={poster} className="size-full" /></div>
      <ol className="list-decimal pl-[6mm]">
        <li>Diese Linie nachmessen, sie muss genau 10 cm lang sein. Sonst beim Drucken „Tatsächliche Größe“ oder 100 % einstellen.
          <span className="mt-[2mm] mb-[1mm] block h-[2.5mm] w-[100mm] border-x-[0.4mm] border-b-[0.4mm] border-black" />
        </li>
        <li>Jedes Blatt links und oben an der gestrichelten Linie abschneiden, wo eine ist. Rechts und unten nichts abschneiden: Dort wird geklebt.</li>
        <li>Je Reihe von links nach rechts kleben: Das nächste Blatt liegt {KLEBERAND / 10} cm über dem vorigen, bis die Linien und Kästchen zusammenpassen.</li>
        <li>Dann die Reihen von oben nach unten ebenso zusammenkleben und den Rand rundum abschneiden.</li>
      </ol>
    </section>
  );
}

const FARBE = { m: "#a9c6cd", w: "#e5b8ab", u: "#cfc7b6" };

/** Das ganze Poster klein, mit den Blättern darüber. */
function Plan({ bild, poster, className }: { bild: Baumbild; poster: Poster; className: string }) {
  const { baum } = useStand();
  const { nutzbar, blaetter, breite, hoehe } = poster;
  const mehrere = blaetter.length > 1;
  const b = Math.max(breite, ...blaetter.map((x) => x.x + nutzbar.breite));
  const h = Math.max(hoehe, ...blaetter.map((x) => x.y + nutzbar.hoehe));
  const schrift = Math.min(nutzbar.breite, nutzbar.hoehe) * 0.28;
  return (
    <svg
      role="img"
      aria-label={mehrere ? `Plan mit ${blaetter.length} Blättern in ${poster.reihen} Reihen` : "Vorschau des Posters"}
      viewBox={`-2 -2 ${b + 4} ${h + 4}`}
      className={className}
    >
      {bild.kaesten.map((k) => {
        const { x, y } = posterstelle(bild, poster.mm, k.x - KLEINER_KASTEN.breite / 2, k.y - KLEINER_KASTEN.hoehe / 2);
        return <rect key={k.schluessel} x={x} y={y} width={KLEINER_KASTEN.breite * poster.mm} height={KLEINER_KASTEN.hoehe * poster.mm} fill={FARBE[baum.personen[k.personId]?.geschlecht ?? "u"]} />;
      })}
      {mehrere && blaetter.map((x) => (
        <g key={`${x.reihe}/${x.spalte}`}>
          <rect x={x.x} y={x.y} width={nutzbar.breite} height={nutzbar.hoehe} fill="none" stroke="#4d4636" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <text x={x.x + nutzbar.breite / 2} y={x.y + nutzbar.hoehe / 2} textAnchor="middle" dominantBaseline="central" fontSize={schrift} fontWeight={700} fill="#1f1b12" stroke="white" strokeWidth={schrift / 7} paintOrder="stroke">
            {x.reihe}/{x.spalte}
          </text>
        </g>
      ))}
    </svg>
  );
}
