import { hauptfoto } from "@/model/fotos";
import type { Person } from "@/model/typen";
import { cn } from "@/lib/utils";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { useFoto } from "@/stand/kontext";

const GROESSEN = {
  winzig: "size-8 text-base",
  klein: "size-11 text-lg",
  mittel: "size-16 text-2xl",
  gross: "size-24 text-4xl sm:size-28 sm:text-5xl",
  kopf: "size-24 text-4xl @min-[30rem]:size-32 @min-[30rem]:text-5xl @min-[44rem]:size-44 @min-[44rem]:text-7xl",
};

/** Hauptfoto; solange keines da ist, steht die Initiale. Männer eckig, Frauen rund. */
export function Bildnis({ person, groesse = "klein" }: { person: Person; groesse?: keyof typeof GROESSEN }) {
  const foto = useFoto(hauptfoto(person));
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 overflow-hidden items-center justify-center border-2 font-serif font-semibold",
        GROESSEN[groesse],
        geschlechtsfarbe(person.geschlecht),
        person.geschlecht === "w" ? "rounded-full" : "rounded-[28%]",
      )}
    >
      {foto ? (
        // Köpfe sind auf Porträts meist im oberen Teil.
        <img src={foto} alt="" className="bildnis size-full object-cover object-[50%_25%]" />
      ) : (
        (person.vorname || person.nachname || "?").charAt(0).toUpperCase()
      )}
    </span>
  );
}
