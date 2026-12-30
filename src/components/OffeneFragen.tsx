import { X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { kurzName } from "@/model/abfragen";
import { hakeFrageAb, stelleFrage } from "@/model/fragen";
import type { Frage } from "@/model/typen";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

/** Eigener Merkzettel: was noch zu klären ist, auf Wunsch zu einer Person, zum Abhaken. */
export function OffeneFragen() {
  const { baum, aendere } = useStand();
  const [text, setzeText] = useState("");
  const [personId, setzePersonId] = useState<string>();
  const [erledigte, setzeErledigte] = useGemerkt("erledigte", false);
  const person = personId ? baum.personen[personId] : undefined;
  const fragen = baum.fragen ?? [];
  const fertig = fragen.filter((f) => f.erledigt);
  const zeile = (f: Frage) => {
    const wer = f.personId ? baum.personen[f.personId] : undefined;
    return (
      <li key={f.id} className="py-1">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            checked={!!f.erledigt}
            onChange={(e) => {
              const ab = e.target.checked;
              aendere(ab ? "Frage abgehakt" : "Frage wieder offen", (b, u) => hakeFrageAb(b, f.id, ab, u.zeit));
            }}
          />
          <span className="min-w-0 flex-1 leading-snug wrap-break-word">{f.text}</span>
        </label>
        {wer && <Link to={`/person/${wer.id}`} className="ml-8 inline-flex min-h-11 items-center text-primary underline underline-offset-4">{kurzName(wer)}</Link>}
      </li>
    );
  };
  return (
    <section aria-labelledby="fragen" className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 id="fragen" className="text-2xl font-semibold">Offene Fragen</h2>
      <ul className="divide-y">{fragen.filter((f) => !f.erledigt).map(zeile)}</ul>
      <form
        className="mt-2 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const frage = text.trim();
          if (!frage) return;
          aendere("Frage notiert", (b, u) => stelleFrage(b, frage, person?.id, u.zeit));
          setzeText("");
          setzePersonId(undefined);
        }}
      >
        <Label htmlFor="neue-frage" className="sr-only">Neue Frage</Label>
        <Input id="neue-frage" className="min-w-[min(15rem,100%)] flex-1" placeholder="Was möchtest du noch herausfinden?" value={text} onChange={(e) => setzeText(e.target.value)} autoComplete="off" />
        {person ? (
          <Button type="button" variant="outline" className="border-input bg-card" onClick={() => setzePersonId(undefined)}>
            {kurzName(person)}
            <X aria-hidden="true" />
            <span className="sr-only">aufheben</span>
          </Button>
        ) : (
          <Personenwahl text="Zu einer Person" onWahl={(p) => setzePersonId(p.id)} />
        )}
        <Button type="submit" disabled={!text.trim()}>Hinzufügen</Button>
      </form>
      {fertig.length > 0 && (
        <>
          <div className="mt-2 flex min-h-11 items-center gap-2">
            <Switch id="erledigte" checked={erledigte} onCheckedChange={setzeErledigte} />
            <Label htmlFor="erledigte" className="flex min-h-11 items-center text-base">Erledigte zeigen ({fertig.length})</Label>
          </div>
          {erledigte && <ul className="divide-y">{fertig.map(zeile)}</ul>}
        </>
      )}
    </section>
  );
}
