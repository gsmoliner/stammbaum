let erlaubt = false;

/** Die Seite wird gleich mit Absicht verlassen; der Browser braucht dann nicht auch noch zu fragen. */
export function erlaubeVerlassen() {
  erlaubt = true;
  // Bleibt der Nutzer doch, weil ein offenes Formular nachfragt, gilt es nicht mehr.
  setTimeout(() => (erlaubt = false), 5000);
}
export const verlassenErlaubt = () => erlaubt;
