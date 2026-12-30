import type { Datum, Tag } from "@/model/typen";

export const MONATE = [
  "Jänner",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

// Auch bundesdeutsche und abgekürzte Schreibweisen erkennen.
const MONATSANFAENGE: [string, number][] = [
  ["jän", 1], ["jan", 1], ["feb", 2], ["mär", 3], ["mar", 3], ["apr", 4], ["mai", 5], ["jun", 6],
  ["jul", 7], ["aug", 8], ["sep", 9], ["okt", 10], ["nov", 11], ["dez", 12],
];

function monatAusWort(wort: string): number | undefined {
  const klein = wort.toLowerCase().replace(/\.$/, "");
  const nummer = MONATSANFAENGE.find(([anfang]) => klein.startsWith(anfang))?.[1];
  if (!nummer) return undefined;
  const voll = MONATE[nummer - 1]!.toLowerCase();
  // „Maier 1900“ darf nicht als Mai gelten: nur ganze Namen oder Abkürzungen zulassen.
  const bekannt = [voll, "januar", "feber", "maerz", "jaenner", "sept"];
  return bekannt.includes(klein) || klein.length === 3 ? nummer : undefined;
}

function gueltig(tag: Tag): Tag | undefined {
  if (tag.j < 1000 || tag.j > 2200) return undefined;
  if (tag.m !== undefined && (tag.m < 1 || tag.m > 12)) return undefined;
  if (tag.t !== undefined && tag.m !== undefined) {
    const tageImMonat = new Date(Date.UTC(tag.j, tag.m, 0)).getUTCDate();
    if (tag.t < 1 || tag.t > tageImMonat) return undefined;
  }
  return tag;
}

function leseTag(eingabe: string): Tag | undefined {
  const s = eingabe.trim();
  let treffer = /^(\d{4})$/.exec(s);
  if (treffer) return gueltig({ j: Number(treffer[1]) });
  treffer = /^(\d{1,2})\s*[./]\s*(\d{4})$/.exec(s);
  if (treffer) return gueltig({ m: Number(treffer[1]), j: Number(treffer[2]) });
  treffer = /^(\d{1,2})\s*[./]\s*(\d{1,2})\s*[./]\s*(\d{4})$/.exec(s);
  if (treffer) return gueltig({ t: Number(treffer[1]), m: Number(treffer[2]), j: Number(treffer[3]) });
  treffer = /^(?:(\d{1,2})\s*\.?\s+|(\d{1,2})\.)?([a-zäöü]+\.?)\s+(\d{4})$/i.exec(s);
  if (treffer) {
    const m = monatAusWort(treffer[3]!);
    if (!m) return undefined;
    const t = treffer[1] ?? treffer[2];
    return gueltig(t ? { t: Number(t), m, j: Number(treffer[4]) } : { m, j: Number(treffer[4]) });
  }
  return undefined;
}

/** Liest eine freie Eingabe. Nicht Deutbares bleibt als Freitext erhalten, nichts geht verloren. */
export function leseDatum(eingabe: string): Datum | undefined {
  const text = eingabe.trim();
  if (!text) return undefined;

  const spanne = /^(?:zwischen\s+(.+?)\s+und\s+(.+)|(\d{4})\s*[-–]\s*(\d{4}))$/i.exec(text);
  if (spanne) {
    const von = leseTag(spanne[1] ?? spanne[3]!);
    const bis = leseTag(spanne[2] ?? spanne[4]!);
    if (von && bis && sortierwert(von) <= sortierwert(bis)) return { text, art: "zwischen", von, bis };
    return { text, art: "freitext" };
  }

  const zusatz = /^(um|ca\.?|circa|etwa|vor|nach)\s*(.+)$/i.exec(text);
  if (zusatz) {
    const von = leseTag(zusatz[2]!);
    const wort = zusatz[1]!.toLowerCase();
    if (von) return { text, art: wort === "vor" || wort === "nach" ? wort : "um", von };
    return { text, art: "freitext" };
  }

  const von = leseTag(text);
  return von ? { text, art: "genau", von } : { text, art: "freitext" };
}

/** Was an einer Datumseingabe vermutlich ein Versehen ist. Sie gilt trotzdem; `statt` ist die vermutlich gemeinte Schreibweise. */
export function pruefeEingabe(eingabe: string, jetzt = new Date()): { hinweis: string; statt?: string } | undefined {
  const text = eingabe.trim();
  const teile = /^(\d{1,2})\s*([.,;:/\- ])\s*(\d{1,2})\s*([.,;:/\- ])\s*(\d{4}|\d{2})$/.exec(text);
  if (teile) {
    const [t, m] = [Number(teile[1]), Number(teile[3])];
    if (teile[5]!.length === 2) return { hinweis: "Bitte das Jahr mit vier Ziffern schreiben, zum Beispiel 1922." };
    const j = Number(teile[5]);
    if (m < 1 || m > 12) return { hinweis: `Einen ${m}. Monat gibt es nicht.` };
    if (!gueltig({ t, m, j: 2000 }) || (j >= 1000 && j <= 2200 && !gueltig({ t, m, j }))) return { hinweis: `Den ${t}. ${MONATE[m - 1]} ${j} gibt es nicht.` };
    if (!leseTag(text) && leseTag(`${t}.${m}.${j}`)) return { hinweis: `Meinst du ${t}.${m}.${j}?`, statt: `${t}.${m}.${j}` };
  }
  const datum = leseDatum(text);
  const spaetestes = datum?.bis ?? datum?.von;
  if (spaetestes && datum?.art !== "vor" && sortierwert(spaetestes) > sortierwert(heute(jetzt).von!)) return { hinweis: "Das liegt in der Zukunft. Stimmt das Jahr?" };
  return undefined;
}

export function zeigeTag({ j, m, t }: Tag): string {
  if (!m) return String(j);
  return t ? `${t}. ${MONATE[m - 1]} ${j}` : `${MONATE[m - 1]} ${j}`;
}

export function zeigeDatum(datum: Datum): string {
  if (datum.art === "freitext" || !datum.von) return datum.text;
  const von = zeigeTag(datum.von);
  if (datum.art === "genau") return von;
  if (datum.art === "zwischen") return datum.bis ? `zwischen ${von} und ${zeigeTag(datum.bis)}` : von;
  return `${datum.art} ${von}`;
}

/** Kurzform für enge Stellen wie die Baumkästchen: nur die Jahreszahl. */
export function zeigeJahr(datum: Datum): string {
  if (datum.art === "freitext" || !datum.von) return "?";
  if (datum.art === "zwischen" && datum.bis) return `${datum.von.j}–${datum.bis.j}`;
  return datum.art === "genau" ? String(datum.von.j) : `${datum.art} ${datum.von.j}`;
}

export function sortierwert({ j, m = 0, t = 0 }: Tag): number {
  return j * 10000 + m * 100 + t;
}

/** Frühester und spätester denkbarer Tag; „um“ mit fünf Jahren Spielraum. */
function grenzen(datum: Datum | undefined): [number, number] | undefined {
  if (!datum?.von) return undefined;
  const { von, bis = von } = datum;
  const [frueh, spaet] = [sortierwert(von), sortierwert({ j: bis.j, m: bis.m ?? 12, t: bis.t ?? 31 })];
  switch (datum.art) {
    case "um":
      return [frueh - 50000, spaet + 50000];
    case "vor":
      return [-Infinity, spaet];
    case "nach":
      return [frueh, Infinity];
    default:
      return [frueh, spaet];
  }
}

/** Nur wenn es auch bei unscharfen Daten sicher ist. */
export function sicherVor(a: Datum | undefined, b: Datum | undefined): boolean {
  const [x, y] = [grenzen(a), grenzen(b)];
  return !!x && !!y && x[1] < y[0];
}

/**
 * Geburt und Tod in der falschen Reihenfolge, als Satz unter dem Feld `wert`. `geburt` oder `tod` ist die andere Angabe.
 * Jahre mit weniger als vier Ziffern zählen nicht, sonst stünde der Satz schon da, während jemand noch tippt.
 */
export function pruefeReihenfolge(wert: string, { geburt, tod }: { geburt?: string; tod?: string }): string | undefined {
  const datum = leseDatum(wert);
  if (!datum?.von || datum.von.j < 1000) return undefined;
  const [g, t] = [leseDatum(geburt ?? ""), leseDatum(tod ?? "")];
  if (sicherVor(datum, g)) return `Das liegt vor der Geburt (${zeigeDatum(g!)}). Stimmt das?`;
  if (sicherVor(t, datum) && t!.von!.j >= 1000) return `Das liegt nach dem Tod (${zeigeDatum(t!)}). Stimmt das?`;
  return undefined;
}

/**
 * Volle Jahre zwischen zwei Daten. `ungefaehr`, wenn Tag oder Monat fehlen oder ein „um“ dabei ist.
 * Bei „vor“, „nach“, „zwischen“ und Freitext lässt sich kein Alter angeben.
 */
export function jahreZwischen(von: Datum, bis: Datum): { jahre: number; ungefaehr: boolean } | undefined {
  const brauchbar = (d: Datum) => d.art === "genau" || d.art === "um";
  if (!von.von || !bis.von || !brauchbar(von) || !brauchbar(bis)) return undefined;
  const a = von.von;
  const b = bis.von;
  let jahre = b.j - a.j;
  let ungefaehr = von.art === "um" || bis.art === "um";
  if (a.m === undefined || b.m === undefined) {
    ungefaehr = true;
  } else if (a.m !== b.m) {
    if (b.m < a.m) jahre -= 1;
  } else if (a.t === undefined || b.t === undefined) {
    ungefaehr = true;
  } else if (b.t < a.t) {
    jahre -= 1;
  }
  return jahre < 0 ? undefined : { jahre, ungefaehr };
}

export function heute(jetzt = new Date()): Datum {
  return {
    text: "heute",
    art: "genau",
    von: { j: jetzt.getFullYear(), m: jetzt.getMonth() + 1, t: jetzt.getDate() },
  };
}

/** „heute, 22:40“, „gestern, 08:05“ oder mit Datum. */
export function zeigeZeitpunkt(zeit: string, jetzt = new Date()): string {
  const wann = new Date(zeit);
  const gestern = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - 1);
  const tag = wann.toDateString() === jetzt.toDateString() ? "heute" : wann.toDateString() === gestern.toDateString() ? "gestern" : zeigeDatum(heute(wann));
  return `${tag}, ${wann.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" })}`;
}
