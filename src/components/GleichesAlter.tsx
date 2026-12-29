import { Bildnis } from "@/components/Bildnis";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import { HOECHSTES, standMit, type Altersbild, type Altersleben, type Altersstand, type Lebensmarke } from "@/model/gleichesalter";
import { generationsname } from "@/model/herkunft";
import type { Person } from "@/model/typen";

const MARKE: Record<Lebensmarke["art"], string> = {
  heirat: "size-3 rounded-full bg-primary",
  kind: "h-3 w-1 rounded-full bg-foreground",
  scheidung: "size-2.5 rounded-full border-2 border-primary bg-card",
  verwitwet: "size-2 rotate-45 bg-muted-foreground",
  elternteil: "size-2 rotate-45 border border-muted-foreground bg-card",
};

/** Die Person und ihre Vorfahren, alle im selben Alter; darunter das ganze Leben als Strich, für alle gleich lang bemessen. */
export function GleichesAlter({ bild, alter, onWahl }: { bild: Altersbild; alter: number; onWahl: (p: Person) => void }) {
  const generationen = [...new Set(bild.leben.map((l) => l.generation))];
  return (
    <div className="grid gap-5">
      {generationen.map((g) => (
        <section key={g} aria-label={g ? generationsname(g) : "Die gewählte Person"}>
          {g > 0 && <h2 className="mb-2 text-xl font-semibold">{generationsname(g)}</h2>}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17.5rem),1fr))] gap-3">
            {bild.leben.filter((l) => l.generation === g).map((l) => <Karte key={l.person.id} leben={l} alter={alter} onWahl={onWahl} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Karte({ leben: l, alter, onWahl }: { leben: Altersleben; alter: number; onWahl: (p: Person) => void }) {
  const s = standMit(l, alter);
  const da = s.zustand === "lebt";
  return (
    <li className="break-inside-avoid">
      <button
        type="button"
        data-zustand={s.zustand}
        onClick={() => onWahl(l.person)}
        className={cn(
          "flex h-full w-full cursor-pointer flex-col gap-2 rounded-xl border bg-card p-3 text-left shadow-sm transition-[background-color,box-shadow,border-color] duration-500 outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring",
          !l.generation && "border-2 border-primary",
          !da && "border-dashed bg-transparent shadow-none",
        )}
      >
        <span className="flex w-full items-start gap-3">
          <span className={cn("transition-[filter,opacity] duration-500", !da && "opacity-45 grayscale")}><Bildnis person={l.person} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-serif text-lg leading-snug font-semibold wrap-break-word">{kurzName(l.person)}</span>
            {l.wie && <span className="block leading-snug text-muted-foreground">{l.wie}</span>}
          </span>
          {da && <span className="shrink-0 font-serif text-xl font-semibold tabular-nums">{l.ungefaehr && "~"}{s.jahr}</span>}
        </span>
        {/* Immer gleich hoch, damit beim Abspielen nichts hüpft. */}
        <span className="block min-h-[4.25em] w-full leading-snug">
          {da ? (
            <>
              {s.jetzt.length > 0 && <span className="block font-semibold text-primary">{s.jetzt.join(" · ")}</span>}
              <span className="block">{s.lage.join(" · ")}</span>
            </>
          ) : (
            <span className="text-muted-foreground">{fehlt(l, s.zustand)}</span>
          )}
        </span>
        <Lebensstrich leben={l} alter={alter} />
      </button>
    </li>
  );
}

function fehlt(l: Altersleben, zustand: Altersstand["zustand"]): string {
  if (zustand === "nochNicht") return `ist heute ${l.ende}`;
  if (zustand === "unbekannt") return "Hier ist nicht eingetragen, wie lange dieses Leben dauerte.";
  return l.ende ? `ist mit ${l.ungefaehr ? "etwa " : ""}${l.ende} gestorben, ${l.geburtsjahr} geboren` : `ist im ersten Lebensjahr gestorben`;
}

const anteil = (alter: number) => `${(Math.min(alter, HOECHSTES) / HOECHSTES) * 100}%`;

function Lebensstrich({ leben: l, alter }: { leben: Altersleben; alter: number }) {
  const laenge = l.ende ?? l.belegtBis;
  return (
    <span aria-hidden="true" className="relative mx-1 mt-auto block h-5 w-[calc(100%-0.5rem)]">
      <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
      <span className={cn("absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full bg-baumlinie/35", l.ende === undefined && "rounded-r-none")} style={{ width: anteil(laenge) }} />
      <span className="absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full bg-baumlinie" style={{ width: anteil(Math.min(alter, laenge)) }} />
      {l.marken.map((m, i) => (
        <span key={i} className={cn("absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ring-1 ring-card", MARKE[m.art], m.alter > alter && "opacity-40")} style={{ left: anteil(m.alter) }} />
      ))}
      <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full bg-destructive" style={{ left: anteil(alter) }} />
    </span>
  );
}

/** Was die Zeichen auf den Strichen bedeuten. */
export function Zeichenerklaerung() {
  const zeichen: [Lebensmarke["art"], string][] = [["heirat", "Hochzeit"], ["scheidung", "Scheidung"], ["kind", "Kind geboren"], ["verwitwet", "Partner/in gestorben"], ["elternteil", "Elternteil gestorben"]];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
      {zeichen.map(([art, text]) => <li key={art} className="flex items-center gap-2"><span aria-hidden="true" className={MARKE[art]} />{text}</li>)}
    </ul>
  );
}
