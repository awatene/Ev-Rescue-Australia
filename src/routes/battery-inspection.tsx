import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Shell } from "@/components/shell";
import { CarArt } from "@/components/car-art";
import { FitPhoto } from "@/components/fit-photo";
import { ServiceDialog } from "@/components/ad-dialog";
import { RegionPreview } from "@/components/region-map";
import { useMarket } from "@/components/market-provider";
import { readState, setIntent } from "@/lib/market/store";
import { CITIES, STATES, canViewAd, isPublicAd, serviceWebsite } from "@/lib/market/data";

type BatterySearch = { state?: string; open?: string; panel?: string; notice?: string };

export const Route = createFileRoute("/battery-inspection")({
  head: () => ({
    meta: [{ title: "Battery inspection businesses in Australia | EV Rescue" }],
  }),
  validateSearch: (search: Record<string, unknown>): BatterySearch => {
    const next: BatterySearch = {};
    if (typeof search.state === "string" && search.state) next.state = search.state;
    if (typeof search.open === "string" && search.open) next.open = search.open;
    if (typeof search.panel === "string" && search.panel) next.panel = search.panel;
    if (typeof search.notice === "string" && search.notice) next.notice = search.notice;
    return next;
  },
  component: BatteryInspectionPage,
});

function BatteryInspectionPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { services, user } = useMarket();
  const [stateFilter, setStateFilter] = useState(search.state ?? "");
  const [cityFilter, setCityFilter] = useState("");
  const [notice, setNotice] = useState(search.notice ?? "");
  const [active, setActive] = useState<{ id: string; contact: boolean; flag: boolean } | null>(null);

  useEffect(() => {
    if (search.state) setStateFilter(search.state);
    setNotice(search.notice ?? "");
  }, [search.state, search.notice]);

  useEffect(() => {
    if (!search.open?.startsWith("service:")) return;
    const id = search.open.slice(8);
    if (!id) return;
    const signedIn = Boolean(readState().user);
    setActive({ id, contact: search.panel === "contact" && signedIn, flag: search.panel === "flag" && signedIn });
  }, [search.open, search.panel, user]);

  const businesses = useMemo(
    () => services.filter((service) => isPublicAd(service) && service.serviceType === "Battery"),
    [services],
  );
  const cities = useMemo(() => {
    const fromAds = businesses.filter((service) => !stateFilter || service.state === stateFilter).map((service) => service.city);
    const known = stateFilter ? (CITIES[stateFilter] ?? []) : Object.values(CITIES).flat();
    return [...new Set([...known, ...fromAds])].sort();
  }, [businesses, stateFilter]);
  const shown = businesses
    .filter((service) => {
      if (stateFilter && service.state !== stateFilter) return false;
      if (cityFilter && service.city !== cityFilter) return false;
      return true;
    })
    .sort((a, b) => Number(a.id.startsWith("mycar-")) - Number(b.id.startsWith("mycar-")));

  const openService = active ? services.find((service) => service.id === active.id && canViewAd(service, user?.email)) : undefined;

  function allowContact(id: string) {
    if (readState().user) return true;
    setIntent({ kind: "contact", id });
    void navigate({ to: "/login" });
    return false;
  }

  function closeDialog() {
    setActive(null);
    if (search.open || search.panel) {
      void navigate({ to: "/battery-inspection", search: stateFilter ? { state: stateFilter } : {}, replace: true });
    }
  }

  function placeAd() {
    if (!readState().user) {
      setIntent({ kind: "list" });
      void navigate({ to: "/login" });
      return;
    }
    void navigate({ to: "/list" });
  }

  return (
    <Shell>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-xl font-bold text-accent sm:text-2xl">Battery inspection</h1>
        <p className="mt-1 text-sm text-muted">Businesses that inspect EV batteries. Filter by state and city.</p>
        {notice === "listed" ? (
          <p className="mt-4 rounded-md border border-accent bg-bg px-4 py-3 text-sm" role="status">
            Your ad is live.
            <button type="button" className="feature-btn glow-hover ml-3 min-h-11 px-3 text-sm" onClick={() => setNotice("")}>
              Dismiss
            </button>
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <select
            aria-label="Battery inspection state"
            className="min-h-11 rounded-md border border-border bg-bg px-3"
            value={stateFilter}
            onChange={(event) => {
              setStateFilter(event.target.value);
              setCityFilter("");
            }}
          >
            <option value="">All states</option>
            {STATES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select aria-label="Battery inspection city" className="min-h-11 rounded-md border border-border bg-bg px-3" value={cityFilter} onChange={(event) => setCityFilter(event.target.value)}>
            <option value="">All cities</option>
            {cities.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <button
            type="button"
            className="min-h-11 px-3 text-sm text-muted"
            onClick={() => {
              setStateFilter("");
              setCityFilter("");
            }}
          >
            Clear
          </button>
        </div>
        <p className="mt-3 text-sm text-muted">{shown.length} businesses</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((service) => (
            <article key={service.id} className="overflow-hidden rounded-md border border-border bg-surface">
              <button type="button" className="block w-full text-left" onClick={() => setActive({ id: service.id, contact: false, flag: false })}>
                {service.photos[0] ? (
                  <FitPhoto src={service.photos[0]} />
                ) : (
                  <div className="aspect-video overflow-hidden">
                    <CarArt make="Other" frame={1} />
                  </div>
                )}
                <div className="p-4">
                  <h2 className="font-semibold">{service.name}</h2>
                  <p className="text-sm text-muted">Battery inspection</p>
                  <p className="mt-1 text-sm text-muted">{service.note}</p>
                  <p className="mt-2 text-sm">Suburb: {service.suburb || service.city}</p>
                  <RegionPreview state={service.state} city={service.city} suburb={service.suburb} radius={service.radiusKm} />
                </div>
              </button>
              <div className="px-4 pb-4">
                {serviceWebsite(service.website) ? (
                  <a className="text-sm break-all text-accent underline" href={serviceWebsite(service.website)} target="_blank" rel="noreferrer">
                    {service.website}
                  </a>
                ) : (
                  <p className="text-sm text-muted">No website listed</p>
                )}
              </div>
            </article>
          ))}
        </div>
        {shown.length === 0 ? <p className="mt-4 text-sm text-muted">No battery inspection businesses listed yet.</p> : null}
        <button type="button" onClick={placeAd} className="glow-hover mt-6 inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-semibold">
          List your business
        </button>
      </main>
      {openService && active ? (
        <ServiceDialog service={openService} showContact={active.contact} startFlag={active.flag} onClose={closeDialog} onContact={() => allowContact(openService.id)} />
      ) : null}
    </Shell>
  );
}
