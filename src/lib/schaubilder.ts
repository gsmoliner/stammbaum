import { Cake, ChartNoAxesGantt, Fan, Hourglass, ListTree, Route, Signature, Waves, type LucideIcon } from "lucide-react";

/** Bilder auf einer verschiebbaren Fläche. */
export type Flaechenart = "faecher" | "leiter" | "doppel" | "leben" | "herkunft";
export type Art = Flaechenart | "alter" | "wanderung" | "namen";

/** Alle Schaubilder in der Reihenfolge der Knöpfe. */
export const SCHAUBILDER: { art: Art; name: string; Symbol: LucideIcon }[] = [
  { art: "faecher", name: "Fächer", Symbol: Fan },
  { art: "leiter", name: "Leiter", Symbol: ListTree },
  { art: "herkunft", name: "Herkunft", Symbol: Waves },
  { art: "doppel", name: "Doppelfächer", Symbol: Hourglass },
  { art: "leben", name: "Lebenslinien", Symbol: ChartNoAxesGantt },
  { art: "alter", name: "Im gleichen Alter", Symbol: Cake },
  { art: "wanderung", name: "Wanderung", Symbol: Route },
  { art: "namen", name: "Namen", Symbol: Signature },
];

export const schaubildadresse = (id: string, art: Art) => `/faecher/${id}${art === "faecher" ? "" : `?art=${art}`}`;
