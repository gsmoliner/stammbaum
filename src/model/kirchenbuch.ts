import type { Kirchenbucheintrag, Person } from "@/model/typen";

/**
 * Die Adresse so, wie sie gespeichert wird; `undefined`, wenn es keine Internetadresse ist. Auch vor dem Anzeigen
 * nötig: Der Text kommt von Bearbeitern oder aus Dateien, ein Link mit „javascript:“ darf nie entstehen.
 */
export function pruefeLink(text: string): string | undefined {
  const t = text.trim();
  if (!t || /\s/.test(t)) return undefined;
  const adresse = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(t) ? t : `https://${t}`;
  if (!URL.canParse(adresse)) return undefined;
  const { protocol, hostname } = new URL(adresse);
  return ["https:", "http:"].includes(protocol) && hostname.includes(".") ? adresse : undefined;
}

/** Ob eine Quelle ein Kirchenbuch ist und nicht etwa eine Seite bei WikiTree. */
export const istKirchenbuch = (titel: string, link: string) =>
  /(^|\.)matricula-online\.eu$/.test(URL.canParse(link) ? new URL(link).hostname : "") ||
  /(tauf|geburts|trauungs|heirats|ehe|sterbe|toten|begräbnis|kirchen|pfarr)b(uch|ücher)|matrik/i.test(titel);

/**
 * Die vertrauliche Notiz ohne Quellen, die die Personenseite schon als Knopf „Im Kirchenbuch ansehen“ zeigt. Nur
 * sichere: Dass ein Fund bloß wahrscheinlich ist, sagt der Knopf nicht. Gespeichert bleibt die Notiz ganz.
 */
export function notizOhneQuellen({ vertraulich, kirchenbuch }: Pick<Person, "vertraulich" | "kirchenbuch">): string {
  const links = new Set(kirchenbuch?.map((k) => k.link).filter(pruefeLink));
  const doppelt = (zeile: string) => links.has(/^Quelle \(Recherche, sicher\): .+, (https?:\/\/\S+)$/.exec(zeile.trim())?.[1] ?? "");
  return (vertraulich ?? "").split("\n").filter((zeile) => !doppelt(zeile)).join("\n").trim();
}

/** Hängt an, was noch fehlt; dieselbe Seite steht nur einmal da. */
export function mitKirchenbuch<P extends Pick<Person, "kirchenbuch">>(p: P, neue: Kirchenbucheintrag[]): P {
  const liste = [...(p.kirchenbuch ?? [])];
  for (const k of neue) if (!liste.some((x) => x.link === k.link)) liste.push(k);
  return liste.length === (p.kirchenbuch?.length ?? 0) ? p : { ...p, kirchenbuch: liste };
}

/**
 * Links aus der vertraulichen Notiz, wie sie bis 0.60.0 beim Übernehmen eines Funds dort landeten. Bloße Hinweise
 * („noch zu prüfen“) bleiben, wo sie sind, weil Gäste diese Links sehen.
 */
export function ausNotiz(notiz: string | undefined): Kirchenbucheintrag[] {
  const links = (notiz ?? "").split("\n").flatMap((zeile) => {
    const [, titel, link] = /^Quelle \(Recherche, [^)]*\): (.+), (https:\/\/\S+)$/.exec(zeile.trim()) ?? [];
    return titel && link && pruefeLink(link) && istKirchenbuch(titel, link) ? [{ link, titel }] : [];
  });
  // Feste Kennungen: Dieselben Daten müssen auf jedem Gerät gleich gehoben werden.
  return links.map((k, i) => ({ id: `k_notiz${i}`, ...k }));
}
