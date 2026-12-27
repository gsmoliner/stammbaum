import { Sparkles } from "lucide-react";
import { Link } from "react-router";
import { kurzName } from "@/model/abfragen";
import { useStand } from "@/stand/kontext";

const HOECHSTENS = 6;
const tag = (zeit: string) => new Date(zeit).toLocaleDateString("de-AT", { day: "numeric", month: "long" });

/** „Neu in der Familie“: wer zuletzt was beigetragen hat. Ohne Beiträge steht hier nichts. */
export function Neuigkeiten() {
  const { baum, gast } = useStand();
  const liste = (gast?.neuigkeiten ?? []).filter((n) => baum.personen[n.personId]).slice(-HOECHSTENS).reverse();
  if (!liste.length) return null;
  return (
    <section aria-labelledby="neuigkeiten" className="mt-8 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 id="neuigkeiten" className="flex items-center gap-2 text-2xl font-semibold"><Sparkles aria-hidden="true" className="size-5 shrink-0 text-primary" />Neu in der Familie</h2>
      <ul className="mt-2 divide-y">
        {liste.map((n, i) => (
          <li key={i}>
            <Link to={`/person/${n.personId}`} className="flex min-h-11 items-center rounded-md py-2 leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring">
              <span className="min-w-0 wrap-break-word">
                <strong>{n.von}</strong> hat bei <span className="font-medium text-primary underline underline-offset-4">{kurzName(baum.personen[n.personId]!)}</span> ergänzt: {n.was.join(", ")}
                <span className="text-muted-foreground"> · {tag(n.zeit)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
