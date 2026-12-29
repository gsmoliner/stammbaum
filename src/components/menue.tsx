import { BookOpen, CalendarDays, ChartColumn, ChartGantt, Clapperboard, Fan, GalleryHorizontalEnd, Handshake, House, ImagePlus, Images, Inbox, ListChecks, MapPinned, SearchCheck, Share2, Waypoints } from "lucide-react";
import type { ReactNode } from "react";
import { useVertraute } from "@/lib/vertraute";
import { useStand } from "@/stand/kontext";

export interface Menueeintrag {
  ziel: string;
  symbol: ReactNode;
  name: string;
  /** Unterseiten, die zu diesem Punkt gehören, auch wenn ihre Adresse anders heißt. */
  aktivBei?: readonly string[];
}

/** Dasselbe für die festen Punkte. Jede neue Seite, die nicht im Menü steht, hier oder unten bei ihrem Punkt eintragen. */
export const START = ["/", "/anfang"];
export const BAUM = ["/baum", "/poster"];
export const PERSONEN = ["/personen", "/person", "/aelteste", "/vorlesen", "/vorschlagen"];

export const gehoertZu = (pathname: string, anfaenge: readonly string[]) =>
  anfaenge.some((anfang) => pathname === anfang || (anfang !== "/" && pathname.startsWith(`${anfang}/`)));

export interface Menuegruppe {
  titel: string;
  /** Steht neben dem Titel, wenn die Gruppe zugeklappt ist und sonst etwas Neues verborgen bliebe. */
  neu?: string;
  /** Kurz, was darin steckt, für die zugeklappte Gruppe. */
  inhalt: string;
  punkte: Menueeintrag[];
}

/** Die Gruppen des Menüs, gleich am PC links und am Handy unter „Mehr“. Gäste sehen nur, was sie dürfen. */
export function useMenuegruppen(): Menuegruppe[] {
  const { hinweise, gast, drive } = useStand();
  const eigener = !gast && !drive?.geteiltVon;
  const neue = (drive?.ergaenzungen.neue ?? 0) + useVertraute().length;
  const gruppen: { titel: string; neu?: string; inhalt: string; punkte: (Menueeintrag | false)[] }[] = [
    {
      titel: "Entdecken",
      inhalt: "Schaubilder, Zeitleiste …",
      punkte: [
        { ziel: "/verwandt", symbol: <Waypoints aria-hidden="true" />, name: "Wie verwandt?" },
        { ziel: "/faecher", symbol: <Fan aria-hidden="true" />, name: "Schaubilder" },
        { ziel: "/zeitleiste", symbol: <ChartGantt aria-hidden="true" />, name: "Zeitleiste" },
        { ziel: "/karte", symbol: <MapPinned aria-hidden="true" />, name: "Karte der Orte", aktivBei: ["/karte", "/orte"] },
        // Gäste sehen keine Höfe: Dort können Angaben über Besitz und Lebende stehen.
        !gast && { ziel: "/hoefe", symbol: <House aria-hidden="true" />, name: "Höfe", aktivBei: ["/hoefe", "/hof", "/vulgonamen"] },
        { ziel: "/kette", symbol: <Handshake aria-hidden="true" />, name: "Händedruck-Kette" },
      ],
    },
    {
      titel: eigener ? "Zeigen und teilen" : "Zeigen",
      inhalt: "Familienbuch, Diashow …",
      punkte: [
        { ziel: "/buch", symbol: <BookOpen aria-hidden="true" />, name: "Familienbuch" },
        { ziel: "/fotowand", symbol: <Images aria-hidden="true" />, name: "Fotowand" },
        { ziel: "/zahlen", symbol: <ChartColumn aria-hidden="true" />, name: "Familie in Zahlen" },
        { ziel: "/diashow", symbol: <GalleryHorizontalEnd aria-hidden="true" />, name: "Diashow" },
        { ziel: "/film", symbol: <Clapperboard aria-hidden="true" />, name: "Familienfilm" },
        // Gäste sehen von Lebenden keine Geburtsdaten.
        !gast && { ziel: "/geburtstage", symbol: <CalendarDays aria-hidden="true" />, name: "Geburtstagskalender" },
        eigener && { ziel: "/zusammen", symbol: <Share2 aria-hidden="true" />, name: "Teilen und mitarbeiten", aktivBei: ["/zusammen", "/teilen", "/bearbeiter"] },
      ],
    },
    {
      titel: "Ergänzen",
      inhalt: hinweise.length > 0 ? "Fotos, Lücken, Prüfliste …" : "Fotos, Lücken …",
      neu: eigener && neue > 0 ? `${neue} neu` : undefined,
      punkte: [
        !gast && { ziel: "/fotos", symbol: <ImagePlus aria-hidden="true" />, name: "Fotos hinzufügen" },
        !gast && { ziel: "/luecken", symbol: <SearchCheck aria-hidden="true" />, name: "Lücken und Fehler" },
        !gast && hinweise.length > 0 && { ziel: "/pruefliste", symbol: <ListChecks aria-hidden="true" />, name: `Prüfliste (${hinweise.length})` },
        eigener && !!drive && { ziel: "/ergaenzungen", symbol: <Inbox aria-hidden="true" />, name: `Ergänzungen${neue > 0 ? ` (${neue} neu)` : ""}`, aktivBei: ["/ergaenzungen", "/funde", "/mitbau", "/bitten"] },
      ],
    },
  ];
  return gruppen.map(({ punkte, ...g }) => ({ ...g, punkte: punkte.filter((p) => !!p) })).filter((g) => g.punkte.length > 0);
}
