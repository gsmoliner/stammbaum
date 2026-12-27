import { bekannt, seitenname } from "@/model/nutzung";

/** Namen für Teile der Oberfläche, nur aus festen Listen. Was nicht im Code steht, etwa ein Name im Stammbaum, bleibt ungenannt. */
export const BEDIENBAR =
  "button, a, input, select, textarea, label, summary, video, audio, [role=button], [role=option], [role=switch], [role=tab], [role=menuitem], [role=checkbox], [role=radio], [data-person], .leaflet-container";
export const FELD = "input:not([type=checkbox], [type=radio], [type=button], [type=submit]), select, textarea";
export const FENSTER = "[role=dialog], [role=alertdialog]";

const beschriftungen = (teil: HTMLElement) => [...((teil as Partial<HTMLInputElement>).labels ?? [])];
const verweis = (teil: Element) => (teil.getAttribute("aria-labelledby") ?? "").split(" ").flatMap((id) => document.getElementById(id) ?? []);

/** In Zeichnungen gibt es kein `innerText`. */
const text = (teil: Element) => (teil as Partial<HTMLElement>).innerText ?? teil.textContent ?? "";

function ersterBekannte(texte: (string | null)[]): string | undefined {
  for (const t of texte) {
    const name = t && bekannt(t);
    if (name) return name;
  }
  return undefined;
}

function ausTexten(teil: HTMLElement): string | undefined {
  // `data-knopf`: Neben der Beschriftung steht dort noch etwas aus dem Stammbaum.
  return ersterBekannte([teil.dataset.knopf ?? null, teil.getAttribute("aria-label"), ...[...verweis(teil), ...beschriftungen(teil)].map(text)]);
}

export function benenne(teil: HTMLElement): string {
  if (teil.dataset.person !== undefined) return "Person im Stammbaum";
  if (teil.matches(".leaflet-container")) return "Landkarte";
  if (teil.matches("[role=option]")) return "Suchtreffer";
  if (teil.matches("input, select, textarea")) return ausTexten(teil) ?? `Feld ohne Namen (${teil.matches("input") ? (teil as HTMLInputElement).type : teil.tagName.toLowerCase()})`;
  const fest = ausTexten(teil) ?? bekannt(text(teil));
  if (fest) return fest;
  const ziel = teil.getAttribute("href");
  if (ziel?.startsWith("#")) return `Link zu ${seitenname(ziel.slice(1).split("?")[0]!)}`;
  if (ziel) return "Link nach außen";
  // Das Symbol auf dem Knopf steht als Klasse im Code, etwa „lucide-trash2“.
  const symbol = [...(teil.querySelector("svg")?.classList ?? [])].find((k) => k.startsWith("lucide-"));
  return symbol ? `Knopf mit Symbol ${symbol.slice(7)}` : "anderer Knopf";
}

/** Wo nichts zu bedienen ist. */
export const benenneFlaeche = (ziel: Element) =>
  ziel.closest("h1, h2, h3") ? "Überschrift" : ziel.closest("img") ? "Bild" : ziel.closest("svg") ? "Zeichnung" : "Text oder Fläche";

export const benenneStelle = (ziel: Element) => {
  const teil = ziel.closest<HTMLElement>(BEDIENBAR);
  return teil ? benenne(teil) : benenneFlaeche(ziel);
};

/** Überschrift eines Fensters oder Abschnitts. */
export function benenneBereich(bereich: Element): string | undefined {
  const ueberschrift = bereich.querySelector("h1, h2, h3");
  return ersterBekannte([bereich.getAttribute("aria-label"), ...[...verweis(bereich), ...(ueberschrift ? [ueberschrift] : [])].map(text)]);
}

/** Der nächste Abschnitt mit bekanntem Namen und das Fenster darüber, von außen nach innen. */
export function ortVon(ziel: Element): string | undefined {
  const fenster = ziel.closest(FENSTER);
  let abschnitt: string | undefined;
  for (let b = ziel.closest("[data-teil], section, nav, aside, form, [role=group]"); b && !abschnitt; b = b.parentElement?.closest("[data-teil], section, nav, aside, form, [role=group]") ?? null) {
    if (fenster && !fenster.contains(b)) break;
    abschnitt = benenneBereich(b);
  }
  const teile = [fenster && `Fenster ${benenneBereich(fenster) ?? "ohne Namen"}`, abschnitt].filter((t) => !!t);
  return teile.length ? teile.join(" › ") : undefined;
}
