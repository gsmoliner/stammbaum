import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Geplantes, Speicherstatus } from "@/components/Rahmen";
import { Button } from "@/components/ui/button";

/** Am Handy der Platz für alles, was nicht in die untere Leiste passt. */
export function Mehr() {
  const [neu, setzeNeu] = useState(false);
  const navigiere = useNavigate();
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8">
      <h1 className="text-3xl font-semibold">Mehr</h1>
      <Button size="lg" onClick={() => setzeNeu(true)}>
        <UserPlus aria-hidden="true" />
        Person hinzufügen
      </Button>
      <Geplantes />
      <Speicherstatus />
      {neu && <PersonHinzufuegen onZu={() => setzeNeu(false)} onFertig={(p) => void navigiere(`/person/${p.id}`)} />}
    </div>
  );
}
