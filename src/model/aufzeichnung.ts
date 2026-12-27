/** Wem Aufzeichnungen gehören. Ohne Kürzel „@/“, denn auch der Dienst bei Cloudflare benutzt das. */
export interface Herkunft {
  geraet: string;
  /** Kennung des Stammbaums; fehlt bei älteren Fassungen der App und solange noch keiner angelegt ist. */
  stammbaum?: string;
}

/**
 * Ergänzt den Stammbaum, wo er fehlt, das Gerät aber nur bei einem einzigen vorkommt. Geräte in `mehrere` waren schon bei
 * mehr als einem dabei; dort wäre es geraten.
 */
export function ordneZu<T extends Herkunft>(eintraege: T[], mehrere: string[] = []): T[] {
  const bei = new Map<string, Set<string>>();
  for (const { geraet, stammbaum } of eintraege) if (stammbaum) bei.set(geraet, (bei.get(geraet) ?? new Set()).add(stammbaum));
  return eintraege.map((e) => {
    const [einziger, zweiter] = bei.get(e.geraet) ?? [];
    return e.stammbaum || !einziger || zweiter || mehrere.includes(e.geraet) ? e : { ...e, stammbaum: einziger };
  });
}
