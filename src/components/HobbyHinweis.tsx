import { Palette } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { useGesehen } from "@/lib/einmal";
import { kurzName } from "@/model/abfragen";
import { hobbyUebernahmen, nimmHobbysZurueck } from "@/model/hobby";
import { useStand } from "@/stand/kontext";

/** Einmal auf der Startseite: Die App hat eine Zeile vom Beruf in ein eigenes Feld verschoben. */
export function HobbyHinweis() {
  const { baum, aendere } = useStand();
  const [gesehen, merke] = useGesehen("hobby-gesehen");
  const { zeit, liste } = hobbyUebernahmen(baum);
  if (!liste.length || gesehen === zeit) return null;
  return (
    <section aria-label="Neu: Hobby" className="mt-6 rounded-xl border bg-card p-4 text-lg">
      <div className="flex items-start gap-3">
        <Palette aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
        <p>
          Das Hobby hat jetzt ein eigenes Feld. Bisher stand es beim Beruf von{" "}
          {liste.map(({ person }, i) => (
            <Fragment key={person.id}>
              {i > 0 && ", "}
              <Link to={`/person/${person.id}`} className="text-primary underline underline-offset-4">{kurzName(person)}</Link>
            </Fragment>
          ))}
          .
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={() => merke(zeit)}>Verstanden</Button>
        <Button variant="outline" onClick={() => aendere("Hobby wieder beim Beruf", nimmHobbysZurueck)}>Zurücknehmen</Button>
      </div>
    </section>
  );
}
