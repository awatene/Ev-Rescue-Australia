import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "Why a repaired write-off EV is worth buying | EV Rescue" },
      {
        name: "description",
        content: "A repaired write-off is a repaired, registered EV at a lower price than the same car with a clean history.",
      },
    ],
  }),
  component: FaqPage,
});

function FaqPage() {
  return (
    <Shell>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-extrabold">Repaired write-off EVs. Why they are worth a look.</h1>
        <p className="mt-4 text-sm leading-relaxed">
          A repaired write-off is a car an insurer paid out on because the repair quote was higher than the car's value at the time. The car was then repaired, checked and put back on the road. You are not buying a wreck. You are buying a repaired car at a lower price.
        </p>

        <section className="mt-8 space-y-3 text-sm">
          <h2 className="text-xl font-bold">Why is a repaired write-off cheaper?</h2>
          <p>
            The insurer writes the car off when the quote to fix it is more than the car's value. That does not mean the car is finished. Once it is repaired and registered, the same make and model is often still for sale at a much higher price with no write-off on the record. The gap is your saving.
          </p>
        </section>

        <section className="mt-8 space-y-3 text-sm">
          <h2 className="text-xl font-bold">Is the car safe to buy?</h2>
          <p>
            A repaired write-off that is registered has been repaired and inspected before it went back on the road. You can also see the history. A PPSR search shows the write-off, and a good seller will have the repair invoices and photos. You know what was done. On many cars that work was panel damage, not the battery or the motor.
          </p>
        </section>

        <section className="mt-8 space-y-3 text-sm">
          <h2 className="text-xl font-bold">Why buy one instead of a normal used EV?</h2>
          <p>
            You get the same car: the same range, the same comfort and the same technology, for less money. The write-off is already in the price. If you plan to keep it and drive it, you get the use of the car without paying the full used-car price.
          </p>
        </section>

        <section className="mt-8 space-y-3 text-sm">
          <h2 className="text-xl font-bold">What are you actually getting?</h2>
          <p>
            A registered EV that has already been repaired, at a fraction of the price of the same car with a clean history. Check the PPSR, read the repair papers, and buy the one that has been done properly.
          </p>
          <p>
            <a href="/cars/repaired-write-off" className="text-accent underline">See repaired write-off EVs for sale</a>
          </p>
        </section>
      </main>
    </Shell>
  );
}
