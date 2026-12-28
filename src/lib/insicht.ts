import { useEffect, useState, type RefObject } from "react";

/** Ob die Stelle schon einmal (fast) zu sehen war. Lange Listen laden damit erst, was gebraucht wird. */
export function useInSicht(stelle: RefObject<Element | null>): boolean {
  const [war, setzeWar] = useState(false);
  useEffect(() => {
    if (!stelle.current) return;
    const waechter = new IntersectionObserver(([e]) => e?.isIntersecting && setzeWar(true), { rootMargin: "300px" });
    waechter.observe(stelle.current);
    return () => waechter.disconnect();
  }, [stelle]);
  return war;
}
