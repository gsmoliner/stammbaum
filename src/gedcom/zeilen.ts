/** Unterste Schicht: Bytes → Text → Baum aus Einträgen. Kennt noch keine Personen oder Familien. */

export interface Eintrag {
  tag: string;
  /** Kennung eines Datensatzes, z. B. „@I12@“. */
  kennung?: string;
  wert: string;
  kinder: Eintrag[];
  zeile: number;
}

export interface Gelesen {
  eintraege: Eintrag[];
  /** Zeilennummern, die nicht dem Format folgen und deshalb an den vorigen Text angehängt wurden. */
  fortgesetzt: number[];
}

/** UTF-8 (mit oder ohne BOM) und UTF-16 erkennen; alles andere stammt praktisch immer aus altem Windows. */
export function dekodiere(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// Genau ein Leerzeichen trennt den Wert; weitere gehören zum Text (wichtig bei CONC).
const ZEILE = /^\s*(\d{1,2})\s+(?:(@[^@\s][^@]*@)\s+)?([A-Z_][A-Z0-9_]*)(?: (.*))?$/;

export function leseZeilen(text: string): Gelesen {
  const wurzel: Eintrag = { tag: "", wert: "", kinder: [], zeile: 0 };
  // stapel[n] ist der zuletzt gelesene Eintrag der Ebene n-1.
  let stapel: Eintrag[] = [wurzel];
  let letzter: Eintrag | undefined;
  const fortgesetzt: number[] = [];

  text.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/).forEach((roh, i) => {
    if (!roh.trim()) return;
    const treffer = ZEILE.exec(roh);
    const ebene = Number(treffer?.[1]);
    // Text wie „1945 kam er zurück“ oder „3 Kinder“ sieht nur aus wie eine neue Zeile.
    if (!treffer || ebene > stapel.length - 1) {
      if (letzter) {
        letzter.wert += `\n${roh}`;
        fortgesetzt.push(i + 1);
      }
      return;
    }
    const [, , kennung, tag, wert = ""] = treffer;
    const eltern = stapel[ebene]!;
    if (tag === "CONC" || tag === "CONT") {
      eltern.wert += tag === "CONT" ? `\n${wert}` : wert;
      letzter = eltern;
      return;
    }
    const eintrag: Eintrag = { tag: tag!, wert, kinder: [], zeile: i + 1, ...(kennung && { kennung }) };
    eltern.kinder.push(eintrag);
    stapel = [...stapel.slice(0, ebene + 1), eintrag];
    letzter = eintrag;
  });

  return { eintraege: wurzel.kinder, fortgesetzt };
}

export function istVerweis(wert: string): boolean {
  return /^@[^@\s#][^@]*@$/.test(wert.trim());
}

/** Text ohne die im Format vorgeschriebene Verdopplung von „@“. */
export function klartext(eintrag: Eintrag | undefined): string {
  return (eintrag?.wert ?? "").replace(/@@/g, "@").trim();
}

const HOECHSTLAENGE = 200;

/** Schreibt einen Eintrag samt CONT für Umbrüche und CONC für überlange Zeilen. */
export function schreibeZeile(ebene: number, tag: string, wert = "", kennung?: string): string[] {
  const kopf = [ebene, kennung, tag].filter((t) => t !== undefined && t !== "").join(" ");
  const zeilen: string[] = [];
  wert.split(/\r\n|\n|\r/).forEach((absatz, i) => {
    teile(absatz).forEach((teil, j) => {
      const anfang = j > 0 ? `${ebene + 1} CONC` : i > 0 ? `${ebene + 1} CONT` : kopf;
      zeilen.push(teil ? `${anfang} ${teil}` : anfang);
    });
  });
  return zeilen;
}

export function maskiere(text: string): string {
  return text.replace(/@/g, "@@");
}

function teile(text: string): string[] {
  const ergebnis: string[] = [];
  let rest = text;
  while (rest.length > HOECHSTLAENGE) {
    let stelle = HOECHSTLAENGE;
    // Nur mitten im Wort trennen: Viele Programme schneiden Leerzeichen am Zeilenrand ab.
    // „@@“ und zusammengesetzte Zeichen (Emoji) dürfen auch nicht zerreißen.
    while (stelle > 1 && /[\s@\uDC00-\uDFFF]/.test(rest.charAt(stelle - 1) + rest.charAt(stelle))) stelle--;
    if (stelle === 1) stelle = HOECHSTLAENGE;
    ergebnis.push(rest.slice(0, stelle));
    rest = rest.slice(stelle);
  }
  return [...ergebnis, rest];
}
