import { Cake, ChartNoAxesGantt, Fan, Hourglass, ListTree, Signature, Utensils, Waves, type LucideIcon } from "lucide-react";

/** Bilder auf einer verschiebbaren Fläche. */
export type Flaechenart = "faecher" | "leiter" | "doppel" | "leben" | "herkunft";
/** Ansichten mit einem Regler für Alter oder Jahr. */
export type Reglerart = "alter" | "tisch";
export type Art = Flaechenart | Reglerart | "namen";

/** Alle Schaubilder in der Reihenfolge der Knöpfe. */
export const SCHAUBILDER: { art: Art; name: string; Symbol: LucideIcon }[] = [
  { art: "faecher", name: "Fächer", Symbol: Fan },
  { art: "leiter", name: "Leiter", Symbol: ListTree },
  { art: "herkunft", name: "Herkunft", Symbol: Waves },
  { art: "doppel", name: "Doppelfächer", Symbol: Hourglass },
  { art: "leben", name: "Lebenslinien", Symbol: ChartNoAxesGantt },
  { art: "alter", name: "Im gleichen Alter", Symbol: Cake },
  { art: "tisch", name: "Familientisch", Symbol: Utensils },
  { art: "namen", name: "Namen", Symbol: Signature },
];

export const schaubildadresse = (id: string, art: Art) => `/faecher/${id}${art === "faecher" ? "" : `?art=${art}`}`;
