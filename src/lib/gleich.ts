/**
 * Derselbe Inhalt, unabhängig von der Reihenfolge der Felder in Objekten; die Reihenfolge in Listen zählt. Ein Feld mit
 * `undefined` gilt als fehlend. Mit `JSON.stringify` allein genügte eine andere Feldfolge, und alles galt als geändert.
 */
export function gleich(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => gleich(x[k], y[k]));
}
