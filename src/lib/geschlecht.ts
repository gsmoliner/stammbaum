import type { Geschlecht } from "@/model/typen";

export function geschlechtsfarbe(geschlecht: Geschlecht): string {
  if (geschlecht === "m") return "bg-mann border-mann-rand";
  if (geschlecht === "w") return "bg-frau border-frau-rand";
  return "bg-neutral border-neutral-rand";
}
