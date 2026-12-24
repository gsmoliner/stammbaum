/** Eigene Seite außerhalb der App: Google verlangt eine Adresse, die sich ohne Anmeldung öffnen lässt. */
export function DatenschutzLink({ className }: { className?: string }) {
  return (
    <p className={className}>
      <a href={`${import.meta.env.BASE_URL}datenschutz.html`} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">Datenschutz</a>
    </p>
  );
}
