import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Shell } from "@/components/shell";
import { useMarket } from "@/components/market-provider";
import { SITE_EMAIL } from "@/lib/market/data";

export const Route = createFileRoute("/battery-inspection")({
  head: () => ({
    meta: [
      { title: "Battery inspection | EV Rescue" },
      {
        name: "description",
        content: "What a used EV battery inspection covers, and how to ask for one before you buy.",
      },
    ],
  }),
  component: BatteryInspectionPage,
});

function BatteryInspectionPage() {
  const { user } = useMarket();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [car, setCar] = useState("");
  const [place, setPlace] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !car.trim() || !place.trim()) {
      setError("Enter your name, a valid email, the car, and the city.");
      setSent(false);
      return;
    }
    setError("");
    setSending(true);
    try {
      const response = await fetch("https://formspree.io/f/xjywpglw", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          _subject: "Battery inspection request for EV Rescue",
          name: name.trim(),
          email: email.trim(),
          message: [
            `To: ${SITE_EMAIL}`,
            "",
            "Battery inspection request",
            `Car: ${car.trim()}`,
            `Place: ${place.trim()}`,
            message.trim() ? `Note: ${message.trim()}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      });
      if (!response.ok) throw new Error("send");
      setCar("");
      setPlace("");
      setMessage("");
      setSent(true);
    } catch {
      setError("The request did not send. Try again in a moment.");
      setSent(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <Shell>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-extrabold">Battery inspection</h1>
        <p className="mt-3 text-sm text-muted">
          A battery inspection checks how much life is left in the pack before you buy. It is about that car, not a general note about the model.
        </p>
        <section className="mt-8">
          <h2 className="text-xl font-bold">What it covers</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
            <li>State of health: how much of the original capacity is left.</li>
            <li>How the car has been charged, including heavy fast charging.</li>
            <li>Whether any battery warranty is still on the car.</li>
            <li>A written result you can read before you pay.</li>
          </ul>
        </section>
        <section className="mt-8">
          <h2 className="text-xl font-bold">On an ad</h2>
          <p className="mt-3 text-sm text-muted">
            Open a vehicle and press Look up battery type. That shows the usual pack for that model and how long those batteries last. It is not a test of that exact car.
          </p>
          <Link to="/cars" className="glow-hover mt-4 inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink">
            Browse vehicles
          </Link>
        </section>
        <section className="mt-10">
          <h2 className="text-xl font-bold">Ask for an inspection</h2>
          <p className="mt-2 text-sm text-muted">
            This goes to <a className="text-accent underline" href={`mailto:${SITE_EMAIL}`}>{SITE_EMAIL}</a>. It does not book a time by itself.
          </p>
          <form className="mt-6 grid gap-3" onSubmit={submit}>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Name</span>
              <input className="min-h-11 w-full rounded-md border border-border bg-bg px-3" value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Email</span>
              <input className="min-h-11 w-full rounded-md border border-border bg-bg px-3" value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Car</span>
              <input className="min-h-11 w-full rounded-md border border-border bg-bg px-3" value={car} placeholder="2021 Tesla Model 3" onChange={(event) => setCar(event.target.value)} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">City</span>
              <input className="min-h-11 w-full rounded-md border border-border bg-bg px-3" value={place} placeholder="Melbourne" onChange={(event) => setPlace(event.target.value)} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Note (optional)</span>
              <textarea className="min-h-24 w-full rounded-md border border-border bg-bg px-3 py-2" value={message} onChange={(event) => setMessage(event.target.value)} />
            </label>
            {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
            {sent ? <p className="text-sm text-accent" role="status">Sent to {SITE_EMAIL}.</p> : null}
            <button type="submit" className="contact-glow glow-hover min-h-11 rounded-md bg-accent text-sm font-semibold text-accent-ink" disabled={sending}>
              {sending ? "Sending…" : "Send request"}
            </button>
          </form>
        </section>
      </main>
    </Shell>
  );
}
