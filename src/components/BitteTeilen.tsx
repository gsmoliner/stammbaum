import { NachrichtTeilen } from "@/components/NachrichtTeilen";
import type { Anfrage } from "@/drive/ergaenzungen";
import { kurzName, lebtVielleicht } from "@/model/abfragen";
import type { Person } from "@/model/typen";

/** Bitte um Ergänzung, zum Verschicken. */
export function BitteTeilen({ anfrage, person }: { anfrage: Anfrage; person: Person }) {
  const text = lebtVielleicht(person)
    ? `Hallo ${person.vorname || kurzName(person)}, in unserem Stammbaum fehlen noch ein paar Angaben zu dir. Magst du sie hier eintragen?`
    : `Hallo, in unserem Stammbaum fehlen noch Angaben zu ${kurzName(person)}. Weißt du etwas? Dann trag es bitte hier ein:`;
  return <NachrichtTeilen adresse={`${window.location.origin}${import.meta.env.BASE_URL}#/e/${anfrage.geheim}`} text={text} />;
}
