import { BookOpen, CalendarDays, ChartColumn, ChartGantt, Clapperboard, Fan, GalleryHorizontalEnd, Globe, Handshake, House, ImagePlus, Images, Inbox, ListChecks, MapPinned, SearchCheck, Share2, Waypoints } from "lucide-react";
import type { ReactNode } from "react";
import { useStand } from "@/stand/kontext";

export interface Menueeintrag {
  ziel: string;
  symbol: ReactNode;
  name: string;
  /** Fehlt im Menü links, weil es dort sonst früher zuklappt; am PC führt die Startseite hin. */
  nurMehr?: true;
}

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
  const neue = drive?.ergaenzungen.neue ?? 0;
  const gruppen: { titel: string; neu?: string; inhalt: string; punkte: (Menueeintrag | false)[] }[] = [
    {
      titel: "Entdecken",
      inhalt: "Schaubilder, Zeitleiste …",
      punkte: [
        { ziel: "/verwandt", symbol: <Waypoints aria-hidden="true" />, name: "Wie verwandt?" },
        { ziel: "/faecher", symbol: <Fan aria-hidden="true" />, name: "Schaubilder" },
        { ziel: "/zeitleiste", symbol: <ChartGantt aria-hidden="true" />, name: "Zeitleiste" },
        { ziel: "/karte", symbol: <MapPinned aria-hidden="true" />, name: "Karte der Orte" },
        // Gäste sehen keine Höfe: Dort können Angaben über Besitz und Lebende stehen.
        !gast && { ziel: "/hoefe", symbol: <House aria-hidden="true" />, name: "Höfe" },
        { ziel: "/kette", symbol: <Handshake aria-hidden="true" />, name: "Händedruck-Kette" },
        { ziel: "/zahlen", symbol: <ChartColumn aria-hidden="true" />, name: "Familie in Zahlen", nurMehr: !gast || undefined },
      ],
    },
    {
      titel: eigener ? "Zeigen und teilen" : "Zeigen",
      inhalt: "Familienbuch, Diashow …",
      punkte: [
        { ziel: "/buch", symbol: <BookOpen aria-hidden="true" />, name: "Familienbuch" },
        { ziel: "/fotowand", symbol: <Images aria-hidden="true" />, name: "Fotowand", nurMehr: !gast || undefined },
        { ziel: "/diashow", symbol: <GalleryHorizontalEnd aria-hidden="true" />, name: "Diashow" },
        { ziel: "/film", symbol: <Clapperboard aria-hidden="true" />, name: "Familienfilm" },
        // Gäste sehen von Lebenden keine Geburtsdaten.
        !gast && { ziel: "/geburtstage", symbol: <CalendarDays aria-hidden="true" />, name: "Geburtstagskalender" },
        eigener && { ziel: "/teilen", symbol: <Share2 aria-hidden="true" />, name: "Familien-Link" },
      ],
    },
    {
      titel: "Ergänzen",
      inhalt: hinweise.length > 0 ? "Fotos, Lücken, Prüfliste …" : "Fotos, Lücken, WikiTree …",
      neu: eigener && neue > 0 ? `${neue} neu` : undefined,
      punkte: [
        !gast && { ziel: "/fotos", symbol: <ImagePlus aria-hidden="true" />, name: "Fotos hinzufügen" },
        !gast && { ziel: "/luecken", symbol: <SearchCheck aria-hidden="true" />, name: "Lücken und Fehler" },
        !gast && hinweise.length > 0 && { ziel: "/pruefliste", symbol: <ListChecks aria-hidden="true" />, name: `Prüfliste (${hinweise.length})` },
        eigener && !!drive && { ziel: "/ergaenzungen", symbol: <Inbox aria-hidden="true" />, name: `Ergänzungen${neue > 0 ? ` (${neue} neu)` : ""}` },
        !gast && { ziel: "/wikitree", symbol: <Globe aria-hidden="true" />, name: "WikiTree-Suche" },
      ],
    },
  ];
  return gruppen.map(({ punkte, ...g }) => ({ ...g, punkte: punkte.filter((p) => !!p) })).filter((g) => g.punkte.length > 0);
}
