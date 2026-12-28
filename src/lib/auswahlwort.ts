import type { Person } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { useStand } from "@/stand/kontext";

/** Warum gerade diese Person hervorgehoben ist: weil man sie gewählt hat oder weil der Stammbaum von ihr ausgeht. */
export function useAuswahlwort(person: Person): "Stammperson" | "Ausgewählt" {
  return startpersonId(useStand().baum) === person.id ? "Stammperson" : "Ausgewählt";
}
