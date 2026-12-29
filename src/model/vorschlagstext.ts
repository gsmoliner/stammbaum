import { leseDatum, zeigeDatum } from "@/model/datum";
import { FELDER, type Ehe, type Vorschlag } from "@/model/ergaenzung";
import { ROLLEN } from "@/model/nochjemand";

const datum = (d: string) => { const gelesen = leseDatum(d); return gelesen && zeigeDatum(gelesen); };
const zeile = (z: Ehe) => [[z.vorname, z.nachname].filter(Boolean).join(" "), datum(z.datum), z.ort].filter(Boolean).join(" · ");

/** Ein Vorschlag, wie ihn der Eigentümer liest. */
export function beschreibe(v: Vorschlag): { titel: string; neu: string } {
  if (v.art === "ehe") return { titel: "Hochzeit", neu: zeile(v.ehe) };
  if (v.art === "scheidung") return { titel: "Scheidung", neu: [v.von && `von ${v.von}`, datum(v.datum) ?? "Datum unbekannt", v.ort].filter(Boolean).join(" · ") };
  if (v.art === "unverheiratet") return { titel: "Nicht verheiratet", neu: `mit ${v.mit}` };
  if (v.art === "name") return { titel: v.wessen === "person" ? "Nachname nach der Hochzeit" : `Nachname nach der Hochzeit, ${v.von ?? "Partnerin oder Partner"}`, neu: v.name };
  if (v.art === "kind") return { titel: "Kind", neu: zeile(v.kind) };
  if (v.art === "nochJemand") {
    const { rolle, vorname, nachname, geburt, tod, verstorben, andere } = v.wer;
    const neu = [[vorname, nachname].filter(Boolean).join(" ") || "Ohne Namen", geburt && `geboren ${datum(geburt)}`, tod ? `gestorben ${datum(tod)}` : verstorben && "verstorben", andere && "aus einer anderen Beziehung"];
    return { titel: ROLLEN[rolle].name, neu: neu.filter(Boolean).join(" · ") };
  }
  if (v.feld === "verstorben") return { titel: FELDER[v.feld], neu: "Ja, Datum unbekannt" };
  return { titel: FELDER[v.feld], neu: v.feld.endsWith("datum") ? datum(v.neu)! : v.neu };
}
