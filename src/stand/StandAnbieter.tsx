import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { Urheber } from "@/model/bearbeiten";
import type { Stammbaum } from "@/model/typen";
import { StandKontext, type Stand } from "@/stand/kontext";

/** Hält den Stammbaum im Arbeitsspeicher. In Phase 2 kommt hier das Speichern in Google Drive dazu. */
export function StandAnbieter({ anfang, children }: { anfang: Stammbaum; children: ReactNode }) {
  const [stand, setzeStand] = useState<{ baum: Stammbaum; vorher?: Stammbaum; text?: string }>({ baum: anfang });
  const [zuletzt, setzeZuletzt] = useState<string[]>([]);

  const aendere = useCallback<Stand["aendere"]>((text, wandle) => {
    const urheber: Urheber = { von: "entwurf@example.org", zeit: new Date().toISOString() };
    setzeStand(({ baum }) => ({ baum: wandle(baum, urheber), vorher: baum, text }));
  }, []);

  const rueckgaengig = useCallback(() => {
    setzeStand((s) => (s.vorher ? { baum: s.vorher } : s));
  }, []);

  const merkeAngesehen = useCallback((id: string) => {
    setzeZuletzt((alt) => (alt[0] === id ? alt : [id, ...alt.filter((x) => x !== id)].slice(0, 6)));
  }, []);

  const wert = useMemo<Stand>(
    () => ({
      baum: stand.baum,
      letzteAenderung: stand.vorher && stand.text,
      aendere,
      rueckgaengig,
      zuletzt: zuletzt.filter((id) => id in stand.baum.personen),
      merkeAngesehen,
    }),
    [stand, zuletzt, aendere, rueckgaengig, merkeAngesehen],
  );
  return <StandKontext value={wert}>{children}</StandKontext>;
}
