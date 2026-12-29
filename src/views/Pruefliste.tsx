import { HinweisListe } from "@/components/HinweisListe";
import { useStand } from "@/stand/kontext";

export function Pruefliste() {
  const { baum, hinweise, hakeAb } = useStand();
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Prüfliste</h1>
      {hinweise.length ? (
        <>
          <p className="mt-3 mb-6 text-lg">
            Diese Stellen waren beim Einlesen nicht eindeutig. Sie bleiben hier stehen, bis du sie abhakst.
          </p>
          <HinweisListe baum={baum} hinweise={hinweise} onErledigt={hakeAb} />
        </>
      ) : (
        <p className="mt-3 text-lg">Es ist nichts offen.</p>
      )}
    </div>
  );
}
