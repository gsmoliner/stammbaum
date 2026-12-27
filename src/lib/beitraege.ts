import { useSyncExternalStore } from "react";
import { gastAmGeraet, gastImFenster } from "@/lib/gast";
import { nochOffene, type Beitrag } from "@/model/beitrag";

/** Was dieser Gast geschickt hat. Je Link, und nur so lange auf dem Gerät, wie es auch das Passwort sein darf. */
const VORSILBE = "beitraege-";
const KEINE: Beitrag[] = [];
const zuhoerer = new Set<() => void>();
let gelesen: { name: string; liste: Beitrag[] } | undefined;

const schluessel = () => VORSILBE + (gastImFenster()?.dateiId ?? "");
const speicher = () => (gastAmGeraet()?.passwort ? localStorage : sessionStorage);

function lies(): Beitrag[] {
  const name = schluessel();
  if (gelesen?.name === name) return gelesen.liste;
  let liste = KEINE;
  try {
    liste = (JSON.parse(speicher().getItem(name) ?? "null") as Beitrag[] | null) ?? KEINE;
  } catch {
    // Unlesbar: Dann fehlt nur die Anzeige, geschickt ist es trotzdem.
  }
  gelesen = { name, liste };
  return liste;
}

function schreibe(liste: Beitrag[]) {
  const name = schluessel();
  gelesen = { name, liste };
  const lege = (l: Beitrag[]) => speicher().setItem(name, JSON.stringify(l));
  try {
    lege(liste);
  } catch {
    try {
      // Kein Platz: lieber ohne Vorschaubilder.
      lege(liste.map(({ bilder, ...b }) => ({ ...b, ...(bilder && { bilder: bilder.map(() => "") }) })));
    } catch {
      // Dann eben nur, bis die Seite neu lädt.
    }
  }
  zuhoerer.forEach((ruf) => ruf());
}

const beobachte = (ruf: () => void) => {
  zuhoerer.add(ruf);
  return () => void zuhoerer.delete(ruf);
};

export const useBeitraege = () => useSyncExternalStore(beobachte, lies);
export const merkeBeitrag = (b: Beitrag) => schreibe([...lies().filter((x) => x.brief !== b.brief), b]);
export const vergissBeitrag = (brief: string) => schreibe(lies().filter((b) => b.brief !== brief));

/** Beim Öffnen des Links: Entschiedenes und sehr Altes verschwindet. */
export function raeumeBeitraegeAuf(erledigt?: string[]) {
  gelesen = undefined;
  const alle = lies();
  const offen = nochOffene(alle, erledigt);
  if (offen.length < alle.length) schreibe(offen);
}

/** Beim Verlassen des Links bleibt nichts davon auf dem Gerät. */
export function vergissBeitraege() {
  gelesen = undefined;
  for (const s of [localStorage, sessionStorage]) for (const name of Object.keys(s)) if (name.startsWith(VORSILBE)) s.removeItem(name);
}
