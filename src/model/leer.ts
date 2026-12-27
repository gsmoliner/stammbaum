import type { Stammbaum } from "@/model/typen";

export function leererStammbaum(titel: string, zeit: string): Stammbaum {
  return {
    schemaVersion: 11,
    meta: { titel, erstellt: zeit, geaendert: zeit },
    personen: {},
    familien: {},
    medien: {},
    orte: {},
    papierkorb: [],
    verlauf: [],
    ignorierteHinweise: [],
  };
}
