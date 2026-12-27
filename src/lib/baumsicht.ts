import { useElternangaben } from "@/lib/geraeteschalter";
import { ohneElternangaben } from "@/model/elternart";
import type { Stammbaum } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/**
 * Der Stammbaum, wie ihn Baum und Schaubilder zeigen: je nach Schalter mit oder ohne Stief-, Adoptiv- und Pflegeeltern.
 * Nur zum Zeichnen; zum Bearbeiten und für die Personenseite gilt immer der ganze Bestand.
 */
export function useBaumsicht(): Stammbaum {
  const { baum } = useStand();
  return useElternangaben() ? baum : ohneElternangaben(baum);
}
