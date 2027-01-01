import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Shell } from "@/components/shell";
import { useMarket } from "@/components/market-provider";
import { isEbikeCar, money, serviceHome, servicePlace, vehicleName } from "@/lib/market/data";

export const Route = createFileRoute("/my-ads")({
  component: MyAdsPage,
});

function sameEmail(value: string | undefined, email: string) {
  return Boolean(value) && value!.trim().toLowerCase() === email.trim().toLowerCase();
}

function MyAdsPage() {
  const { user, cars, parts, services, draft, setIntent, pauseCar, pausePart, pauseService, removeCar, removePart, removeService } = useMarket();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (user) return;
    setIntent({ kind: "mine" });
    void navigate({ to: "/login" });
  }, [user, navigate, setIntent]);

  if (!user) {
    return (
      <Shell>
        <main className="mx-auto max-w-3xl px-4 py-10">
          <p className="text-sm text-muted">Sign in to see your ads.</p>
        </main>
      </Shell>
    );
  }

  const email = user.email;
  const mine = cars.filter((car) => sameEmail(car.ownerEmail, email) || sameEmail(car.contactEmail, email));
  const myCars = mine.filter((car) => !isEbikeCar(car));
  const myBikes = mine.filter((car) => isEbikeCar(car));
  const myParts = parts.filter((part) => sameEmail(part.ownerEmail, email) || sameEmail(part.contactEmail, email));
  const myServices = services.filter(
    (service) => sameEmail(service.ownerEmail, email) || (service.id.startsWith("service-") && sameEmail(service.email, email)),
  );
  const total = myCars.length + myBikes.length + myParts.length + myServices.length;

  return (
    <Shell>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-extrabold">My ads</h1>
        <p className="mt-2 text-sm text-muted">
          Ads listed by {user.name} ({user.email}). Demo cars already on the site are not included.
        </p>
        {draft ? (
          <p className="mt-4 rounded-md border border-border bg-surface px-4 py-3 text-sm">
            You have an unfinished ad on this device.{" "}
            <Link to="/list" className="font-semibold text-accent">
              Continue listing
            </Link>
          </p>
        ) : null}
        {total === 0 ? (
          <p className="mt-6 text-sm text-muted">
            You have not published an ad yet.{" "}
            <Link to="/list" className="font-semibold text-accent">
              Place a free ad
            </Link>
          </p>
        ) : null}

        <AdGroup title="EVs" empty={myCars.length === 0}>
          {myCars.map((car) => (
            <div key={car.id} className="flex items-center gap-3 rounded-md border border-border bg-surface p-3">
              <Link to="/cars" search={{ open: `car:${car.id}` }} className="flex min-w-0 flex-1 gap-3">
                <Thumb src={car.photos[0]} />
                <span>
                  <span className="block font-semibold">
                    {vehicleName(car)}
                  </span>
                  <span className="block text-sm text-muted">
                    {car.city}, {car.state}
                    {car.featured ? " · Featured" : ""}
                    {car.review === "pending" ? " · Waiting for a check. Not on EV's for sale yet." : ""}
                    {car.review === "rejected" ? " · Not approved. Open your inbox for how to place it again." : ""}
                    {car.review === "paused" ? " · Paused. Not on EV's for sale." : ""}
                    {!car.review ? " · On EV's for sale" : ""}
                  </span>
                  <span className="block text-sm font-semibold text-accent">{money(car.price)}</span>
                </span>
              </Link>
              <AdActions
                edit={`car:${car.id}`}
                paused={car.review === "paused"}
                canPause={!car.review || car.review === "paused"}
                confirming={confirmDelete === car.id}
                onPause={() => pauseCar(car.id, car.review !== "paused")}
                onAskDelete={() => setConfirmDelete(car.id)}
                onCancelDelete={() => setConfirmDelete(null)}
                onDelete={() => {
                  removeCar(car.id);
                  setConfirmDelete(null);
                }}
              />
            </div>
          ))}
        </AdGroup>

        <AdGroup title="eBikes" empty={myBikes.length === 0}>
          {myBikes.map((car) => (
            <div key={car.id} className="flex items-center gap-3 rounded-md border border-border bg-surface p-3">
              <div className="flex min-w-0 flex-1 gap-3">
                <Thumb src={car.photos[0]} />
                <span>
                  <span className="block font-semibold">
                    {vehicleName(car)}
                  </span>
                  <span className="block text-sm text-muted">eBikes are no longer listed. You can delete this ad.</span>
                  <span className="block text-sm font-semibold text-accent">{money(car.price)}</span>
                </span>
              </div>
              <AdActions
                edit={`car:${car.id}`}
                paused={car.review === "paused"}
                canPause={!car.review || car.review === "paused"}
                confirming={confirmDelete === car.id}
                onPause={() => pauseCar(car.id, car.review !== "paused")}
                onAskDelete={() => setConfirmDelete(car.id)}
                onCancelDelete={() => setConfirmDelete(null)}
                onDelete={() => {
                  removeCar(car.id);
                  setConfirmDelete(null);
                }}
              />
            </div>
          ))}
        </AdGroup>

        <AdGroup title="Parts" empty={myParts.length === 0}>
          {myParts.map((part) => (
            <div key={part.id} className="flex items-center gap-3 rounded-md border border-border bg-surface p-3">
              <Link to="/" search={{ open: `part:${part.id}` }} className="flex min-w-0 flex-1 gap-3">
                <Thumb src={part.photos[0]} />
                <span>
                  <span className="block font-semibold">{part.title}</span>
                  <span className="block text-sm text-muted">
                    {part.city}, {part.state}
                    {part.featured ? " · Featured" : ""}
                    {part.review === "pending" ? " · Waiting for a check" : ""}
                    {part.review === "rejected" ? " · Not approved. Open your inbox for how to place it again." : ""}
                    {part.review === "paused" ? " · Paused. Not on EV parts." : ""}
                    {!part.review ? " · On EV parts" : ""}
                  </span>
                  <span className="block text-sm font-semibold text-accent">{money(part.price)}</span>
                </span>
              </Link>
              <AdActions
                edit={`part:${part.id}`}
                paused={part.review === "paused"}
                canPause={!part.review || part.review === "paused"}
                confirming={confirmDelete === part.id}
                onPause={() => pausePart(part.id, part.review !== "paused")}
                onAskDelete={() => setConfirmDelete(part.id)}
                onCancelDelete={() => setConfirmDelete(null)}
                onDelete={() => {
                  removePart(part.id);
                  setConfirmDelete(null);
                }}
              />
            </div>
          ))}
        </AdGroup>

        <AdGroup title="Services" empty={myServices.length === 0}>
          {myServices.map((service) => (
            <div key={service.id} className="flex items-center gap-3 rounded-md border border-border bg-surface p-3">
              <Link to={serviceHome(service.serviceType)} search={{ open: `service:${service.id}` }} className="flex min-w-0 flex-1 gap-3">
                <Thumb src={service.photos[0]} />
                <span>
                  <span className="block font-semibold">{service.name}</span>
                  <span className="block text-sm text-muted">
                    {service.serviceType === "Charger" ? "Home charger installer" : service.serviceType === "Battery" ? "Pre-purchase and battery inspection" : service.mobile ? "Mobile service" : "Service centre"} · {service.serviceType === "Charger" || service.serviceType === "Battery" ? "" : `${service.serviceType} · `}{servicePlace(service)}
                    {service.featured ? " · Featured" : ""}
                    {service.review === "pending" ? " · Waiting for a check" : ""}
                    {service.review === "rejected" ? " · Not approved. Open your inbox for how to place it again." : ""}
                    {service.review === "paused" ? ` · Paused. Not on ${service.serviceType === "Charger" ? "Charging" : service.serviceType === "Battery" ? "Pre-purchase and battery inspections" : "EV workshops"}.` : ""}
                    {!service.review ? ` · On ${service.serviceType === "Charger" ? "Charging" : service.serviceType === "Battery" ? "Pre-purchase and battery inspections" : "EV workshops"}` : ""}
                  </span>
                </span>
              </Link>
              <AdActions
                edit={`service:${service.id}`}
                paused={service.review === "paused"}
                canPause={!service.review || service.review === "paused"}
                confirming={confirmDelete === service.id}
                onPause={() => pauseService(service.id, service.review !== "paused")}
                onAskDelete={() => setConfirmDelete(service.id)}
                onCancelDelete={() => setConfirmDelete(null)}
                onDelete={() => {
                  removeService(service.id);
                  setConfirmDelete(null);
                }}
              />
            </div>
          ))}
        </AdGroup>
      </main>
    </Shell>
  );
}

function AdActions({
  edit,
  paused,
  canPause,
  confirming,
  onPause,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: {
  edit: string;
  paused: boolean;
  canPause: boolean;
  confirming: boolean;
  onPause: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-2">
      <Link to="/list" search={{ edit }} className="glow-hover inline-flex min-h-11 items-center justify-center rounded-md border border-border px-3 text-sm font-semibold">
        Edit
      </Link>
      {canPause ? (
        <button type="button" className="glow-hover min-h-11 rounded-md border border-border px-3 text-sm font-semibold" onClick={onPause}>
          {paused ? "Resume ad" : "Pause ad"}
        </button>
      ) : null}
      {confirming ? (
        <>
          <button type="button" className="glow-hover min-h-11 rounded-md border border-danger px-3 text-sm font-semibold text-danger" onClick={onDelete}>
            Delete for sure
          </button>
          <button type="button" className="min-h-11 rounded-md px-3 text-sm text-muted" onClick={onCancelDelete}>
            Cancel
          </button>
        </>
      ) : (
        <button type="button" className="glow-hover min-h-11 rounded-md border border-danger px-3 text-sm font-semibold text-danger" onClick={onAskDelete}>
          Delete ad
        </button>
      )}
    </div>
  );
}

function AdGroup({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  if (empty) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-3 grid gap-3">{children}</div>
    </section>
  );
}

function Thumb({ src }: { src?: string }) {
  if (!src) return <span className="h-16 w-24 shrink-0 rounded-md bg-bg" />;
  return <img src={src} alt="" className="h-16 w-24 shrink-0 rounded-md bg-black object-contain" />;
}
