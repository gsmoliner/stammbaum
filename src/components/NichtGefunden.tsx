import { Link } from "react-router";
import { Button } from "@/components/ui/button";

export function NichtGefunden() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-semibold">Diese Person gibt es nicht mehr</h1>
      <p className="mt-3 mb-6 text-muted-foreground">Vielleicht wurde sie gelöscht oder das Hinzufügen rückgängig gemacht.</p>
      <Button asChild><Link to="/">Zur Startseite</Link></Button>
    </div>
  );
}
