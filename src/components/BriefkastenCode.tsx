import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BriefkastenFehler } from "@/lib/briefkasten";

/** Nur hier läuft der Briefkasten. */
const ADRESSE = "https://alois-ahnenbuch.pages.dev/";

const OFFEN: Record<string, string> = {
  speicher: "Der Speicher BRIEFKASTEN fehlt.",
  code: "Der Code BRIEFKASTEN_CODE fehlt.",
  "code-zu-kurz": "Der Code BRIEFKASTEN_CODE hat weniger als 20 Zeichen.",
};

/** So lang verlangt ihn auch der Briefkasten (functions/api/briefkasten). */
const MINDESTENS = 20;

/** Einmaliges Verbinden mit dem Briefkasten. */
export function BriefkastenCode({ onCode, text }: { onCode: (code: string) => Promise<void>; text?: string }) {
  const id = useId();
  const [code, setzeCode] = useState("");
  const [zeigen, setzeZeigen] = useState(false);
  const [wartet, setzeWartet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  /** Was bei der Einrichtung fehlt; steht nur im Abschnitt für den Betreuer. */
  const [technik, setzeTechnik] = useState("");
  const [falscheAdresse, setzeFalscheAdresse] = useState(false);
  const sende = async (e: FormEvent) => {
    e.preventDefault();
    const laenge = code.trim().length;
    if (laenge < MINDESTENS) {
      return setzeFehler(`Der Code hat mindestens ${MINDESTENS} Zeichen, eingegeben ${laenge === 1 ? "ist 1" : `sind ${laenge}`}.${laenge ? " Vielleicht fehlt beim Einfügen ein Stück." : ""}`);
    }
    setzeWartet(true);
    setzeFehler("");
    setzeTechnik("");
    setzeFalscheAdresse(false);
    try {
      await onCode(code.trim());
    } catch (f) {
      const { grund, offen } = f instanceof BriefkastenFehler ? f : { grund: "netz", offen: [] };
      setzeFehler(
        grund === "code" ? "Dieser Code passt nicht. Schau bitte, ob er vollständig ist, oder frag, wer die App betreut."
        : offen.length ? "Der Briefkasten ist noch nicht fertig eingerichtet. Bitte sag Bescheid, wer die App betreut."
        : grund === "fehlt" ? "Unter dieser Internetadresse gibt es keinen Briefkasten."
        : "Das hat nicht geklappt. Bitte prüfe die Internetverbindung und versuche es noch einmal.",
      );
      setzeTechnik(offen.map((o) => OFFEN[o] ?? o).join(" "));
      setzeFalscheAdresse(grund === "fehlt" && !window.location.href.startsWith(ADRESSE));
      setzeWartet(false);
    }
  };
  return (
    <form onSubmit={(e) => void sende(e)} className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 className="text-2xl font-semibold">Briefkasten verbinden</h2>
      <p className="mt-2">{text ?? "Antworten kommen verschlüsselt in einem Briefkasten an. Dafür fragt die App einmal nach dem Code und danach nicht mehr."}</p>
      <Label htmlFor={id} className="mt-4 text-base">Code des Briefkastens</Label>
      <p id={`${id}-hinweis`} className="text-muted-foreground">
        Den Code hat, wer die App für dich betreut. Es ist nicht das Passwort vom Familien-Link.
      </p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <Input id={id} type={zeigen ? "text" : "password"} aria-describedby={`${id}-hinweis`} className="min-w-[min(14rem,100%)] flex-1" value={code} onChange={(e) => setzeCode(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} />
        <Button type="button" variant="outline" size="icon" aria-label="Code anzeigen" aria-pressed={zeigen} onClick={() => setzeZeigen(!zeigen)}>
          {zeigen ? <EyeOff /> : <Eye />}
        </Button>
        <Button type="submit" disabled={wartet}>{wartet ? "Wird geprüft …" : "Verbinden"}</Button>
      </div>
      {fehler && <p role="alert" className="mt-3 font-medium text-destructive">{fehler}</p>}
      {falscheAdresse && <a href={ADRESSE + window.location.hash} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">Die App an der richtigen Adresse öffnen</a>}
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring">Für den Betreuer der App</summary>
        {technik && <p className="mb-2 font-medium">{technik}</p>}
        <p>
          Der Code steht bei Cloudflare als BRIEFKASTEN_CODE. Ist er vergessen, setz einen neuen, denn Cloudflare zeigt ihn nicht mehr an: bei Cloudflare unter „Workers &amp; Pages“ dein Projekt öffnen, dann „Settings“ und
          „Variables and Secrets“. Trag bei BRIEFKASTEN_CODE einen neuen Code mit mindestens {MINDESTENS} Zeichen ein und veröffentliche unter „Deployments“
          einmal neu. Schon verschickte Links bleiben gültig.
        </p>
      </details>
    </form>
  );
}
