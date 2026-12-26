import { interpolateRgb } from "d3";
import { Fragment, useId } from "react";
import { alsKnopf } from "@/lib/taste";
import { kurzName } from "@/model/abfragen";
import { MONATE, zeigeDatum } from "@/model/datum";
import { BLATT, ringstelle, wuchs, type Ringbild, type Ringpunkt } from "@/model/jahresringe";
import type { Person } from "@/model/typen";

// Holz bleibt Holz: Das Blatt sieht in jedem Farbprofil gleich aus, so wie es gedruckt wird.
const FARBE = {
  papier: "#fbf6ea", tinte: "#33261a", leise: "#6b5640", rinde: "#5a3d26", linie: "#8d6137", krieg: "#4a2a17",
  m: "#1f5673", w: "#a23a25", u: "#4f4a40", hochzeit: "#33261a", hell: "#fffaf0",
};
const holz = interpolateRgb("#c08a52", "#f0d9ad");
const SCHRITTE = 120;

/** Geschlossene Linie entlang eines Rings. */
function ringpfad(radius: number): string {
  const punkte = Array.from({ length: SCHRITTE }, (_, i) => ringstelle((i / SCHRITTE) * 2 * Math.PI, radius));
  return `M${punkte.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("L")}Z`;
}

/** Bogen für Schrift; in der unteren Hälfte andersherum, damit nichts auf dem Kopf steht. */
function schriftbogen(mitte: number, spanne: number, radius: number): string {
  const unten = Math.cos(mitte) < 0;
  const punkte = Array.from({ length: 25 }, (_, i) => ringstelle(mitte + spanne * (i / 24 - 0.5), radius));
  if (unten) punkte.reverse();
  return `M${punkte.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("L")}`;
}

export function Jahresringe({ bild, titel, person, onWahl }: { bild: Ringbild; titel: string; person?: Person; onWahl: (p: Person) => void }) {
  const kennung = useId();
  const { ringe, punkte, kriege } = bild;
  const { mitte, holz: rand, rinde, breite } = BLATT;
  const nahe = punkte.filter((p) => p.nah);
  const schilder = beschrifte(nahe);
  /** Wo der Name eines Kriegs am weitesten von den beschrifteten Punkten weg ist. */
  const freierWinkel = (radius: number) => {
    const abstand = (w: number) => {
      const { x, y } = ringstelle(w, radius);
      return Math.min(...schilder.map((s) => Math.hypot(s.x + (s.anker === "start" ? 60 : -60) - x, s.y - y)), Infinity);
    };
    return [1.75, 1.6, 1.4, 1.15, 0.85, 0.6, 0.4, 0.25].map((w) => w * Math.PI).reduce((a, b) => (abstand(b) > abstand(a) ? b : a));
  };
  return (
    <>
      <rect width={BLATT.breite} height={BLATT.hoehe} fill={FARBE.papier} />
      <path d={ringpfad(rand + rinde)} fill={FARBE.rinde} />
      <path d={ringpfad(rand + rinde * 0.45)} fill="none" stroke="#7d5838" strokeWidth={2.5} strokeDasharray="14 5 6 7" />
      {ringe.toReversed().map((r) => (
        <path key={r.jahrzehnt} d={ringpfad(r.aussen)} fill={holz(r.aussen / rand)} stroke={FARBE.linie} strokeWidth={1.3} />
      ))}
      {/* Feine Jahre dazwischen, nur wo Platz ist. */}
      {ringe.filter((r) => r.aussen - r.innen > 12).flatMap((r) =>
        [0.2, 0.4, 0.6, 0.8].map((t) => <path key={`${r.jahrzehnt} ${t}`} d={ringpfad(r.innen + (r.aussen - r.innen) * t)} fill="none" stroke={FARBE.linie} strokeOpacity={0.22} strokeWidth={0.7} />),
      )}
      {kriege.map((k) => {
        const [mittig, dick] = [(k.innen + k.aussen) / 2, k.aussen - k.innen];
        const farbe = holz(mittig / rand);
        const w = freierWinkel(k.aussen);
        return (
          <g key={k.name}>
            <path d={ringpfad(mittig)} fill="none" stroke={FARBE.krieg} strokeOpacity={0.5} strokeWidth={dick} />
            <path id={`${kennung}${k.name}`} d={schriftbogen(w, 1.2, k.aussen + (Math.cos(w) < 0 ? 11 : 3))} fill="none" />
            <text textAnchor="middle" fill={FARBE.krieg} fontSize={12} className="font-semibold tracking-wide" stroke={farbe} strokeWidth={3} style={{ paintOrder: "stroke" }}>
              <textPath href={`#${kennung}${k.name}`} startOffset="50%">{k.name}</textPath>
            </text>
          </g>
        );
      })}
      {punkte.filter((p) => !p.nah).map((p) => <Punkt key={p.schluessel} punkt={p} onWahl={onWahl} />)}
      {ringe.map((r) => {
        const dick = r.aussen - r.innen;
        if (dick < 10 && r.jahrzehnt % 50) return null;
        const y = mitte.y - ((r.innen + r.aussen) / 2) * wuchs(0);
        return (
          <text key={r.jahrzehnt} x={mitte.x} y={y + 4} textAnchor="middle" fill={FARBE.tinte} fontSize={Math.min(13, Math.max(9, dick * 0.75))} className="font-semibold" stroke={holz(r.aussen / rand)} strokeWidth={3} style={{ paintOrder: "stroke" }}>
            {r.jahrzehnt}
          </text>
        );
      })}
      {MONATE.map((name, i) => {
        const w = ((i + 0.5) / 12) * 2 * Math.PI;
        return (
          <Fragment key={name}>
            <path id={`${kennung}m${i}`} d={schriftbogen(w, 0.5, rand + rinde + (Math.cos(w) < 0 ? 23 : 10))} fill="none" />
            <text textAnchor="middle" fill={FARBE.leise} fontSize={17} className="font-serif italic">
              <textPath href={`#${kennung}m${i}`} startOffset="50%">{name}</textPath>
            </text>
          </Fragment>
        );
      })}
      {nahe.map((p) => <Punkt key={p.schluessel} punkt={p} onWahl={onWahl} />)}
      {schilder.map((s) => (
        <text key={s.schluessel} x={s.x} y={s.y} textAnchor={s.anker} fill={FARBE.tinte} fontSize={s.gross ? 17 : 14} className="pointer-events-none font-serif font-semibold" stroke={FARBE.papier} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }}>
          {s.text}
        </text>
      ))}

      <text x={breite / 2} y={1068} textAnchor="middle" fill={FARBE.tinte} fontSize={Math.min(58, 1500 / titel.length)} className="font-serif font-semibold">{titel}</text>
      <text x={breite / 2} y={1114} textAnchor="middle" fill={FARBE.leise} fontSize={24}>
        {ringe[0]!.jahrzehnt} bis heute · {bild.geburten} Geburten · {bild.hochzeiten} Hochzeiten
      </text>
      <path d={`M${breite / 2 - 60},1146H${breite / 2 + 60}`} stroke={FARBE.linie} strokeWidth={1.5} />
      <g fontSize={19} fill={FARBE.tinte}>
        <text x={breite / 2} y={1190} textAnchor="middle">Jeder Ring ist ein Jahrzehnt, innen das älteste. Je mehr Kinder geboren wurden, desto breiter ist er.</text>
        <text x={breite / 2} y={1218} textAnchor="middle">Rundherum läuft das Jahr, vom 1. Jänner oben im Uhrzeigersinn.</text>
        <g transform={`translate(${person ? 275 - 4 * Math.min(18, (person.vorname || kurzName(person)).length) : 332},1262)`}>
          <circle cx={0} cy={-6} r={6} fill={FARBE.m} /><circle cx={16} cy={-6} r={6} fill={FARBE.w} />
          <text x={32}>Geburt</text>
          <Ehering x={134} y={-6} />
          <text x={152}>Hochzeit</text>
          <rect x={256} y={-14} width={26} height={16} fill={FARBE.krieg} fillOpacity={0.6} />
          <text x={292}>Krieg</text>
          {person && (
            <>
              <circle cx={372} cy={-6} r={8} fill={FARBE[person.geschlecht]} stroke={FARBE.linie} strokeWidth={2} />
              <text x={390}>{kuerze(person.vorname || kurzName(person), 18)}</text>
            </>
          )}
        </g>
        {bild.ohneTag > 0 && (
          <text x={breite / 2} y={1302} textAnchor="middle" fill={FARBE.leise} fontSize={16}>
            {bild.ohneTag === 1 ? "1 Geburt" : `${bild.ohneTag} Geburten`} ohne genauen Tag {bild.ohneTag === 1 ? "zählt" : "zählen"} in der Breite der Ringe mit.
          </text>
        )}
      </g>
    </>
  );
}

function Ehering({ x, y, gross }: { x: number; y: number; gross?: boolean }) {
  const r = gross ? 6 : 3.6;
  return (
    <g fill="none" stroke={FARBE.hochzeit} strokeWidth={gross ? 2.2 : 1.4}>
      <circle cx={x - r * 0.6} cy={y} r={r} />
      <circle cx={x + r * 0.6} cy={y} r={r} />
    </g>
  );
}

function Punkt({ punkt: p, onWahl }: { punkt: Ringpunkt; onWahl: (p: Person) => void }) {
  const { x, y } = ringstelle(p.winkel, p.radius);
  const namen = p.personen.map(kurzName).join(" und ");
  const text = `${namen}, ${p.art === "geburt" ? "geboren" : "Hochzeit"} ${zeigeDatum(p.datum)}`;
  const erste = p.personen[0];
  if (!erste) return null;
  return (
    <g {...alsKnopf(text, () => onWahl(erste))} className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-black [&:focus-visible>circle]:stroke-3">
      <title>{text}</title>
      {/* Größere Fläche zum Treffen. */}
      <circle cx={x} cy={y} r={9} fill="transparent" />
      {p.art === "hochzeit" ? (
        <Ehering x={x} y={y} gross={!!p.nah} />
      ) : (
        <circle cx={x} cy={y} r={p.nah === "selbst" ? 9 : p.nah ? 6.5 : 4} fill={FARBE[erste.geschlecht]} stroke={FARBE.hell} strokeWidth={p.nah === "selbst" ? 3.5 : p.nah ? 2 : 0.8} />
      )}
    </g>
  );
}

const kuerze = (text: string, laenge: number) => (text.length > laenge ? `${text.slice(0, laenge - 1)}…` : text);

/** Namen neben den Punkten der gewählten Person; was sich überdecken würde, rückt nach unten. */
function beschrifte(punkte: Ringpunkt[]) {
  const rang = { selbst: 0, hochzeit: 1, kind: 2 };
  const belegt: { x0: number; x1: number; y: number }[] = [];
  return [...punkte].sort((a, b) => rang[a.nah!] - rang[b.nah!] || a.jahr - b.jahr).map((p) => {
    const { x, y } = ringstelle(p.winkel, p.radius);
    const gross = p.nah === "selbst";
    const partner = p.personen[1];
    const wer = p.nah === "hochzeit" ? (partner ? `mit ${partner.vorname || kurzName(partner)}` : "Hochzeit") : (p.personen[0]!.vorname || kurzName(p.personen[0]!));
    const text = `${kuerze(wer, 22)} ${p.datum.von!.j}`;
    const breite = text.length * (gross ? 9 : 7.4);
    const rechts = x + 14 + breite < BLATT.breite - 8;
    const x0 = rechts ? x + 14 : x - 14 - breite;
    let ty = y + 5;
    for (let i = 0; i < 12 && belegt.some((b) => x0 < b.x1 && x0 + breite > b.x0 && Math.abs(ty - b.y) < 17); i++) ty += 6;
    belegt.push({ x0, x1: x0 + breite, y: ty });
    return { schluessel: p.schluessel, text, gross, x: rechts ? x + 14 : x - 14, y: ty, anker: rechts ? ("start" as const) : ("end" as const) };
  });
}
