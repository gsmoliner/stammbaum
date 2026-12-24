import type { Geschlecht } from "@/model/typen";

const FARBE = { m: "bg-mann border-mann-rand", w: "bg-frau border-frau-rand", u: "bg-neutral border-neutral-rand" };

// Deckend gemischt statt durchsichtig: Unter den Kästchen laufen die Linien durch.
const GEDAEMPFT = {
  m: "bg-[color-mix(in_srgb,var(--mann)_40%,var(--baumflaeche))] border-[color-mix(in_srgb,var(--mann-rand)_65%,var(--baumflaeche))]",
  w: "bg-[color-mix(in_srgb,var(--frau)_40%,var(--baumflaeche))] border-[color-mix(in_srgb,var(--frau-rand)_65%,var(--baumflaeche))]",
  u: "bg-[color-mix(in_srgb,var(--neutral)_40%,var(--baumflaeche))] border-[color-mix(in_srgb,var(--neutral-rand)_65%,var(--baumflaeche))]",
};

export function geschlechtsfarbe(geschlecht: Geschlecht, gedaempft = false): string {
  return (gedaempft ? GEDAEMPFT : FARBE)[geschlecht];
}
