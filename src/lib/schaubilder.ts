import { Cake, ChartNoAxesGantt, Fan, Hourglass, ListTree, Route, ScanFace, Signature, Waves, type LucideIcon } from "lucide-react";

/** Bilder auf einer verschiebbaren Fläche. */
export type Flaechenart = "faecher" | "leiter" | "doppel" | "leben" | "herkunft";
export type Art = Flaechenart | "alter" | "wanderung" | "gesichter" | "namen";

/** Alle Schaubilder in der Reihenfolge der Knöpfe. */
export const SCHAUBILDER: { art: Art; name: string; Symbol: LucideIcon }[] = [
  { art: "faecher", name: "Fächer", Symbol: Fan },
  { art: "leiter", name: "Leiter", Symbol: ListTree },
  { art: "herkunft", name: "Herkunft", Symbol: Waves },
  { art: "doppel", name: "Doppelfächer", Symbol: Hourglass },
  { art: "leben", name: "Lebenslinien", Symbol: ChartNoAxesGantt },
  { art: "alter", name: "Gleich alt", Symbol: Cake },
  { art: "wanderung", name: "Wanderung", Symbol: Route },
  { art: "gesichter", name: "Gesichter", Symbol: ScanFace },
  { art: "namen", name: "Namen", Symbol: Signature },
];

export const schaubildadresse = (id: string, art: Art) => `/faecher/${id}${art === "faecher" ? "" : `?art=${art}`}`;
