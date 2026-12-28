import { SuchDialog } from "@/components/PersonenSuche";
import { vollerName } from "@/model/abfragen";
import { useStand } from "@/stand/kontext";

/** Legt für den ganzen Stammbaum fest, bei wem er beginnt. */
export function StammpersonDialog({ offen, onOffen }: { offen: boolean; onOffen: (offen: boolean) => void }) {
  const { baum, aendere } = useStand();
  return (
    <SuchDialog
      titel="Person wählen"
      hinweis="Bei dieser Person beginnt der Stammbaum."
      offen={offen}
      ohne={[baum.meta.stammpersonId ?? ""]}
      onOffen={onOffen}
      onWahl={(p) =>
        aendere(`Der Stammbaum beginnt jetzt bei ${vollerName(p)}`, (stand) => ({
          ...stand,
          meta: { ...stand.meta, stammpersonId: p.id },
        }))
      }
    />
  );
}
