import { feldZu, type Lesefeld, type Lesung } from "@/model/lesung";

/** Anklickbare Zeile neben dem Foto, die das passende Feld heranholt. */
export const FELDZEILE = "flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 text-left leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring";

/** Weiße Ziffern bleiben darauf lesbar. Fest, weil sie auf dem Foto liegen und nicht zum Farbprofil gehören. */
export const FELDFARBEN: Record<Lesefeld["art"], string> = {
  person: "#1f7a45",
  vater: "#1c5cab",
  mutter: "#b0265f",
  grosseltern: "#a85800",
  nachtrag: "#6a3799",
  anderes: "#55565a",
};
const [GRUND, SCHRIFT, LEISE, FALSCH] = ["#fcf8f0", "#23291f", "#575a4c", "#9c2f22"];
const SERIFEN = '"Source Serif 4 Variable", serif';
const GERADE = '"Source Sans 3 Variable", sans-serif';

export interface Beigabe {
  name: string;
  link?: string;
  durchgesehen: boolean;
  /** Mit „Stimmt nicht“ markiert. */
  falsch: { id: string; titel: string; neu: string }[];
}

/** Zeilen, die in die Breite passen; Absätze bleiben, überlange Wörter wie Links werden geteilt. */
export function umbrich(text: string, breite: number, miss: (t: string) => number): string[] {
  return text.split("\n").flatMap((absatz) => {
    const zeilen: string[] = [];
    let zeile = "";
    for (const wort of absatz.split(/\s+/).filter(Boolean)) {
      if (zeile && miss(`${zeile} ${wort}`) <= breite) {
        zeile += ` ${wort}`;
        continue;
      }
      if (zeile) zeilen.push(zeile);
      zeile = "";
      for (const zeichen of wort) {
        if (zeile && miss(zeile + zeichen) > breite) {
          zeilen.push(zeile);
          zeile = "";
        }
        zeile += zeichen;
      }
    }
    return [...zeilen, zeile];
  });
}

/** Foto mit nummerierten Feldern, darunter die Abschrift: zum Aufheben und Drucken. */
export async function zeichneLesebild(foto: Blob, lesung: Lesung, { name, link, durchgesehen, falsch }: Beigabe): Promise<Blob> {
  const bild = await createImageBitmap(foto);
  // Die Schriften lädt der Browser sonst erst, wenn sie auf der Seite vorkommen.
  await Promise.allSettled([`600 20px ${SERIFEN}`, `400 20px ${GERADE}`, `700 20px ${GERADE}`].map((s) => document.fonts.load(s)));

  const breite = Math.min(2400, Math.max(1600, bild.width));
  const rand = Math.round(breite * 0.025);
  const innen = breite - 2 * rand;
  const mass = innen / bild.width;
  const bildhoehe = Math.round(bild.height * mass);
  const grad = breite / 58;
  const zeilenhoehe = grad * 1.4;
  const felder = lesung.felder ?? [];

  const flaeche = document.createElement("canvas");
  const stift = flaeche.getContext("2d")!;
  /** Erst rechnen, dann zeichnen: Die Höhe steht erst fest, wenn alles umbrochen ist. */
  const auftraege: (() => void)[] = [];
  let y = rand;
  const schreibe = (text: string, { schrift = `400 ${grad}px ${GERADE}`, farbe = SCHRIFT, x = rand, hoehe = zeilenhoehe } = {}) => {
    stift.font = schrift;
    for (const zeile of umbrich(text, breite - rand - x, (t) => stift.measureText(t).width)) {
      y += hoehe;
      const unten = y - hoehe * 0.28;
      auftraege.push(() => {
        stift.font = schrift;
        stift.fillStyle = farbe;
        stift.fillText(zeile, x, unten);
      });
    }
  };
  const ueberschrift = (text: string) => {
    y += grad * 0.8;
    schreibe(text, { schrift: `600 ${grad * 1.35}px ${SERIFEN}`, hoehe: grad * 1.9 });
  };
  const nummer = (stelle: number, x: number, mitte: number) => {
    const halb = grad * 0.78;
    stift.beginPath();
    stift.arc(x, mitte, halb, 0, 2 * Math.PI);
    stift.fillStyle = FELDFARBEN[felder[stelle]!.art];
    stift.fill();
    stift.lineWidth = grad * 0.1;
    stift.strokeStyle = "#fff";
    stift.stroke();
    stift.fillStyle = "#fff";
    stift.font = `700 ${grad * 0.95}px ${GERADE}`;
    stift.textAlign = "center";
    stift.fillText(String(stelle + 1), x, mitte + grad * 0.33);
    stift.textAlign = "left";
  };
  const alsFalsch = (f: Beigabe["falsch"][number], x = rand) => schreibe(`Stimmt nicht laut Durchsicht: ${f.titel}, „${f.neu}“`, { schrift: `700 ${grad}px ${GERADE}`, farbe: FALSCH, x });

  schreibe(lesung.titel ?? "Eintrag im Kirchenbuch", { schrift: `600 ${grad * 1.9}px ${SERIFEN}`, hoehe: grad * 2.5 });
  schreibe(`Zu ${name}`, { farbe: LEISE });
  y += grad * 0.6;
  const oben = y;
  y += bildhoehe;
  auftraege.push(() => {
    stift.drawImage(bild, rand, oben, innen, bildhoehe);
    const dicke = grad * 0.12;
    for (const f of felder) {
      for (const [l, o, r, u] of f.flaechen) {
        const kasten = [rand + (l / 1000) * innen, oben + (o / 1000) * bildhoehe, ((r - l) / 1000) * innen, ((u - o) / 1000) * bildhoehe] as const;
        stift.globalAlpha = 0.16;
        stift.fillStyle = FELDFARBEN[f.art];
        stift.fillRect(...kasten);
        stift.globalAlpha = 1;
        stift.lineWidth = dicke;
        stift.strokeStyle = FELDFARBEN[f.art];
        stift.strokeRect(...kasten);
      }
    }
    // Zuletzt, damit kein Feld eine Nummer überdeckt.
    const imBild = (wert: number, von: number, laenge: number) => Math.min(von + laenge - grad, Math.max(von + grad, von + (wert / 1000) * laenge));
    for (const [i, f] of felder.entries()) nummer(i, imBild(f.flaechen[0]![0], rand, innen), imBild(f.flaechen[0]![1], oben, bildhoehe));
  });

  const beiFeld = (id: string) => feldZu(felder, id);
  if (felder.length) {
    ueberschrift("Abschrift in heutiger Schrift");
    const x = rand + grad * 2.4;
    for (const [i, f] of felder.entries()) {
      y += grad * 0.35;
      const mitte = y + zeilenhoehe * 0.4;
      auftraege.push(() => nummer(i, rand + grad, mitte));
      schreibe(f.titel, { schrift: `700 ${grad}px ${GERADE}`, farbe: FELDFARBEN[f.art], x });
      schreibe(f.text, { x });
      for (const nein of falsch) if (beiFeld(nein.id) === i) alsFalsch(nein, x);
    }
  } else {
    ueberschrift("In heutigem Deutsch");
    schreibe(lesung.text ?? "");
    if (lesung.abschrift) {
      ueberschrift("Buchstabe für Buchstabe");
      schreibe(lesung.abschrift);
    }
  }
  const uebrige = falsch.filter((f) => beiFeld(f.id) === undefined);
  if (uebrige.length) y += grad * 0.5;
  for (const f of uebrige) alsFalsch(f);

  y += grad * 0.8;
  if (lesung.hinweis) schreibe(`Hinweis: ${lesung.hinweis}`, { farbe: LEISE });
  if (link) schreibe(link, { farbe: LEISE });
  const heute = new Date().toLocaleDateString("de-AT", { dateStyle: "long" });
  schreibe(`[?] nicht sicher gelesen, […] unleserlich. Gelesen von einer KI, ${durchgesehen ? `durchgesehen am ${heute}` : "noch nicht ganz durchgesehen"}.`, { farbe: LEISE });

  flaeche.width = breite;
  flaeche.height = Math.ceil(y + rand);
  stift.fillStyle = GRUND;
  stift.fillRect(0, 0, flaeche.width, flaeche.height);
  stift.imageSmoothingQuality = "high";
  for (const zeichne of auftraege) zeichne();
  bild.close();
  return new Promise((ja, nein) => flaeche.toBlob((b) => (b ? ja(b) : nein(new Error("Bild lässt sich nicht umwandeln"))), "image/jpeg", 0.88));
}
