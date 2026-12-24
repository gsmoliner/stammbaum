import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { titelVon } from "@/model/titel";
import { useStand } from "@/stand/kontext";

export function TitelAendern() {
  const { baum, aendere } = useStand();
  const bisher = titelVon(baum);
  const [titel, setzeTitel] = useState<string>();
  const neu = (titel ?? bisher).trim();
  return (
    <form
      className="flex flex-wrap gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!neu || neu === bisher) return;
        aendere(`Titel ist jetzt „${neu}“`, (stand) => ({ ...stand, meta: { ...stand.meta, titel: neu } }));
        // Danach wieder dem Stammbaum folgen, etwa bei „Rückgängig“.
        setzeTitel(undefined);
      }}
    >
      <Input aria-label="Titel" className="min-w-0 flex-1 basis-60" maxLength={60} value={titel ?? bisher} onChange={(e) => setzeTitel(e.target.value)} />
      <Button type="submit" disabled={!neu || neu === bisher}>Speichern</Button>
    </form>
  );
}
