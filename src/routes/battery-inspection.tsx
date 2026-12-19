import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { TilePhoto } from "@/components/car-art";
import { Shell } from "@/components/shell";
import { ServiceDialog } from "@/components/ad-dialog";
import { useMarket } from "@/components/market-provider";
import { readState, setIntent } from "@/lib/market/store";
import { ALL_CITIES, CITIES, STATES, canViewAd, coversCity, coversState, isPublicAd, servicePlace } from "@/lib/market/data";
import { premiumFirst } from "@/lib/market/widen";
import { shareCardLoader, shareHead } from "@/lib/market/share-preview";

type BatterySearch = { state?: string; open?: string; panel?: string; notice?: string };

export const Route = createFileRoute("/battery-inspection")({
  loaderDeps: ({ search }) => ({ open: search.open ?? "" }),
  loader: ({ deps }) => shareCardLoader(deps.open, "service"),
  head: ({ loaderData }) => shareHead(loaderData ?? null, "Battery inspection businesses in Australia | EV Rescue"),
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
    const fromAds = businesses.filter((service) => coversState(service.state, stateFilter) && service.city !== ALL_CITIES).map((service) => service.city);
    const known = stateFilter ? (CITIES[stateFilter] ?? []) : Object.values(CITIES).flat();
    return [...new Set([...known, ...fromAds])].sort();
  }, [businesses, stateFilter]);
  const shown = premiumFirst(
    businesses
      .filter((service) => {
        if (!coversState(service.state, stateFilter)) return false;
        if (!coversCity(service.city, cityFilter)) return false;
        return true;
      })
      .sort((a, b) => Number(a.id.startsWith("mycar-")) - Number(b.id.startsWith("mycar-"))),
    "battery",
  );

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
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
          {shown.map((service) => (
            <article key={service.id} className="overflow-hidden rounded-md border border-border bg-surface">
              <button type="button" className="block w-full text-left" onClick={() => setActive({ id: service.id, contact: false, flag: false })}>
                <TilePhoto src={service.photos.find((photo) => photo.trim())} />
                <div className="px-3 py-2">
                  <h2 className="line-clamp-1 text-sm font-semibold">{service.name}</h2>
                  {service.note ? <p className="mt-1 line-clamp-1 text-xs text-muted">{service.note}</p> : null}
                  <p className="mt-1 text-xs">{servicePlace(service)}</p>
                </div>
              </button>
            </article>
          ))}
        </div>
        {shown.length === 0 ? <p className="mt-4 text-sm text-muted">No battery inspection businesses listed yet.</p> : null}
        <button type="button" onClick={placeAd} className="glow-hover mt-6 inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-semibold">
          List your business
        </button>
      </main>
      {openService && active ? (
        <ServiceDialog service={openService} showContact={active.contact} startFlag={active.flag} onClose={closeDialog} onContact={() => allowContact(openService.id)} onOpenService={(id) => setActive({ id, contact: false, flag: false })} />
      ) : null}
    </Shell>
  );
}
