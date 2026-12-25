import { ALargeSmall, BookOpen, ChartGantt, Clapperboard, Database, Expand, Fan, GalleryHorizontalEnd, Globe, Handshake, Inbox, ListChecks, MapPinned, SearchCheck, Share2, UserPlus, UsersRound, Waypoints } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Aktualisieren } from "@/components/Aktualisieren";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Speicherampel } from "@/components/Speicherampel";
import { Speicherstatus } from "@/components/Rahmen";
import { VerbesserungVorschlagen } from "@/components/Verbesserung";
import { Button } from "@/components/ui/button";
import { useStand } from "@/stand/kontext";

/** Am Handy der Platz für alles, was nicht in die untere Leiste passt. */
export function Mehr() {
  const [neu, setzeNeu] = useState(false);
  const navigiere = useNavigate();
  const { hinweise, gast, drive } = useStand();
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 kompakt:gap-2.5 kompakt:py-5">
      <h1 className="text-3xl font-semibold">Mehr</h1>
      {drive?.geteiltVon && <p className="-mt-4 text-muted-foreground">Gemeinsam mit {drive.geteiltVon}</p>}
      <VerbesserungVorschlagen size="lg" className="border-input bg-card" />
      <Speicherampel />
      {!gast && (
        <Button size="lg" onClick={() => setzeNeu(true)}>
          <UserPlus aria-hidden="true" />
          Person hinzufügen
        </Button>
      )}
      <Aktualisieren size="lg" variant="outline" className="border-input bg-card" />
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/baum/alle">
          <Expand aria-hidden="true" />
          Ganzer Stammbaum
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/personen">
          <UsersRound aria-hidden="true" />
          Alle Personen
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/verwandt">
          <Waypoints aria-hidden="true" />
          Wie sind wir verwandt?
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/faecher">
          <Fan aria-hidden="true" />
          Fächer
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/zeitleiste">
          <ChartGantt aria-hidden="true" />
          Zeitleiste
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/karte">
          <MapPinned aria-hidden="true" />
          Karte der Orte
        </Link>
      </Button>
      {!gast && (
        <Button asChild size="lg" variant="outline" className="border-input bg-card">
          <Link to="/luecken">
            <SearchCheck aria-hidden="true" />
            Lücken und Fehler
          </Link>
        </Button>
      )}
      {!gast && (
        <Button asChild size="lg" variant="outline" className="border-input bg-card">
          <Link to="/wikitree">
            <Globe aria-hidden="true" />
            WikiTree-Suche
          </Link>
        </Button>
      )}
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/buch">
          <BookOpen aria-hidden="true" />
          Familienbuch
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/diashow">
          <GalleryHorizontalEnd aria-hidden="true" />
          Diashow
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/film">
          <Clapperboard aria-hidden="true" />
          Familienfilm
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/kette">
          <Handshake aria-hidden="true" />
          Händedruck-Kette
        </Link>
      </Button>
      {!gast && !drive?.geteiltVon && (
        <Button asChild size="lg" variant="outline" className="border-input bg-card">
          <Link to="/teilen">
            <Share2 aria-hidden="true" />
            Familien-Link
          </Link>
        </Button>
      )}
      {drive && !drive.geteiltVon && (
        <Button asChild size="lg" variant="outline" className="border-input bg-card">
          <Link to="/ergaenzungen">
            <Inbox aria-hidden="true" />
            Ergänzungen{drive.ergaenzungen.neue > 0 && ` (${drive.ergaenzungen.neue} neu)`}
          </Link>
        </Button>
      )}
      {hinweise.length > 0 && (
        <Button asChild size="lg" variant="outline" className="border-input bg-card">
          <Link to="/pruefliste">
            <ListChecks aria-hidden="true" />
            Prüfliste ({hinweise.length})
          </Link>
        </Button>
      )}
      {!gast && (
        <Button asChild size="lg" variant="outline" className="border-input bg-card">
          <Link to="/daten">
            <Database aria-hidden="true" />
            Daten
          </Link>
        </Button>
      )}
      <Button asChild size="lg" variant="outline" className="border-input bg-card">
        <Link to="/anzeige">
          <ALargeSmall aria-hidden="true" />
          Anzeige: Größe und Farben
        </Link>
      </Button>
      <Speicherstatus />
      <DatenschutzLink />
      {neu && <PersonHinzufuegen onZu={() => setzeNeu(false)} onFertig={(p) => void navigiere(`/person/${p.id}`)} />}
    </div>
  );
}
