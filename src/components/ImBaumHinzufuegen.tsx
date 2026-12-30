import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { Echt } from "@/stand/Echt";
import { useStand } from "@/stand/kontext";

/** „Hinzufügen“ aus dem Stammbaum heraus, wo auch noch nicht Übernommenes zu sehen ist: Daran lässt sich nichts anhängen. */
export function ImBaumHinzufuegen({ bezug, onZu }: { bezug: Bezug; onZu: () => void }) {
  const { baum: gezeigt, mitbauen } = useStand();
  const baum = mitbauen?.echt ?? gezeigt;
  const { familieId, geschwister, ...rest } = bezug;
  const person = baum.personen[bezug.person.id] ?? bezug.person;
  return <Echt><PersonHinzufuegen bezug={{ ...rest, person, ...(geschwister && { geschwister: baum.personen[geschwister.id] ?? geschwister }), ...((familieId === "" || (familieId && familieId in baum.familien)) && { familieId }) }} onZu={onZu} /></Echt>;
}
