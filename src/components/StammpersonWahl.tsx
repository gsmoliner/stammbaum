import { useId, useMemo, useState } from "react";
import { SuchDialog } from "@/components/PersonenSuche";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import type { Stammbaum } from "@/model/typen";
import { vorschlaegeStammperson, zaehleAngehoerige } from "@/model/uebersicht";

interface Props {
  baum: Stammbaum;
  wert?: string;
  onWert: (personId: string) => void;
}

/** Bei wem soll der Stammbaum beginnen? Vorgeschlagen werden Personen, bei denen viel zu sehen ist. */
export function StammpersonWahl({ baum, wert, onWert }: Props) {
  const name = useId();
  const [suche, setzeSuche] = useState(false);
  const vorschlaege = useMemo(() => vorschlaegeStammperson(baum), [baum]);
  const [andereId, setzeAndereId] = useState<string>();
  const andere = andereId ? baum.personen[andereId] : undefined;
  const auswahl = [
    ...vorschlaege,
    ...(andere && !vorschlaege.some((v) => v.person.id === andere.id)
      ? [{ person: andere, angehoerige: zaehleAngehoerige(baum, andere) }]
      : []),
  ];
  return (
    <fieldset className="mt-8 min-w-0">
      <legend className="font-serif text-2xl font-semibold">Bei wem soll der Stammbaum beginnen?</legend>
      <p className="mt-1 text-muted-foreground">Das lässt sich später auf der Startseite ändern.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {auswahl.map(({ person, angehoerige }) => (
          <label
            key={person.id}
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-input bg-card px-3 py-2 has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring"
          >
            <input
              type="radio"
              name={name}
              checked={person.id === wert}
              onChange={() => onWert(person.id)}
              className="size-5 shrink-0 accent-primary outline-none"
            />
            <PersonenAngaben person={person} zusatz={`${angehoerige} Angehörige`} />
          </label>
        ))}
      </div>
      <Button type="button" variant="outline" className="mt-3 border-input bg-card" onClick={() => setzeSuche(true)}>
        Andere Person suchen
      </Button>
      <SuchDialog
        titel="Stammperson wählen"
        hinweis="Bei dieser Person beginnt der Stammbaum."
        offen={suche}
        onOffen={setzeSuche}
        baum={baum}
        onWahl={(p) => {
          setzeAndereId(p.id);
          onWert(p.id);
        }}
      />
    </fieldset>
  );
}
