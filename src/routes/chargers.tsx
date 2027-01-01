import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { TilePhoto } from "@/components/car-art";
import { Shell } from "@/components/shell";
import { OpeningAd, ServiceDialog } from "@/components/ad-dialog";
import { useMarket } from "@/components/market-provider";
import { readState, setIntent } from "@/lib/market/store";
import { ALL_CITIES, CITIES, STATES, coversCity, coversState, isNationwide, isPublicAd, servicePlace, stateName } from "@/lib/market/data";
import { featureFirst } from "@/lib/market/widen";
import { kilometresBetween } from "@/lib/market/distance";
import { openedListing, shareHead } from "@/lib/market/share-preview";
import { useOpenedItem } from "@/lib/market/use-open-listing";

type ChargersSearch = { state?: string; open?: string; panel?: string; notice?: string };

export const Route = createFileRoute("/chargers")({
  loaderDeps: ({ search }) => ({ open: search.open ?? "" }),
  loader: ({ deps }) => openedListing(deps.open, "service"),
  head: ({ loaderData }) => shareHead(loaderData?.card ?? null, "Charging in Australia | EV Rescue"),
  validateSearch: (search: Record<string, unknown>): ChargersSearch => {
    const next: ChargersSearch = {};
    if (typeof search.state === "string" && search.state) next.state = search.state;
    if (typeof search.open === "string" && search.open) next.open = search.open;
    if (typeof search.panel === "string" && search.panel) next.panel = search.panel;
    if (typeof search.notice === "string" && search.notice) next.notice = search.notice;
    return next;
  },
  component: ChargersPage,
});

type PlaceQuery = { state: string; city: string };

const emptyPlaceQuery: PlaceQuery = { state: "", city: "" };

function samePlaceQuery(a: PlaceQuery, b: PlaceQuery) {
  return a.state === b.state && a.city === b.city;
}

function hasPlaceQuery(query: PlaceQuery) {
  return Boolean(query.state || query.city);
}

function ChargersPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { services, user } = useMarket();
  const [draft, setDraft] = useState<PlaceQuery>({ state: search.state ?? "", city: "" });
  const [applied, setApplied] = useState<PlaceQuery>({ state: search.state ?? "", city: "" });
  const [notice, setNotice] = useState(search.notice ?? "");
  const [active, setActive] = useState<{ id: string; contact: boolean; flag: boolean } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setDraft((current) => ({ ...current, state: search.state ?? "" }));
    setApplied((current) => ({ ...current, state: search.state ?? "" }));
    setNotice(search.notice ?? "");
  }, [search.state, search.notice]);

  useEffect(() => {
    if (!search.open?.startsWith("service:")) return;
    const id = search.open.slice(8);
    if (!id) return;
    const signedIn = Boolean(readState().user);
    setActive({ id, contact: search.panel === "contact" && signedIn, flag: search.panel === "flag" && signedIn });
  }, [search.open, search.panel, user]);

  const installers = useMemo(
    () => services.filter((service) => isPublicAd(service) && service.serviceType === "Charger"),
    [services],
  );
  const cities = useMemo(() => {
    const fromAds = installers.filter((service) => coversState(service.state, draft.state) && service.city !== ALL_CITIES).map((service) => service.city);
    const known = draft.state ? (CITIES[draft.state] ?? []) : Object.values(CITIES).flat();
    return [...new Set([...known, ...fromAds])].sort();
  }, [installers, draft.state]);
  const searching = hasPlaceQuery(applied);
  const isMatch = (service: (typeof installers)[number]) => coversState(service.state, applied.state) && coversCity(service.city, applied.city);
  const exact = searching ? installers.filter(isMatch) : installers;
  const origin = applied.city || applied.state ? { state: applied.state, city: applied.city } : null;
  const nearby = searching
    ? installers
        .filter((service) => !isMatch(service))
        .map((service) => ({ service, km: origin && !isNationwide(service.state) ? kilometresBetween(origin, { state: service.state, city: service.city }) : null }))
        .sort((a, b) => {
          if (a.km == null && b.km == null) return 0;
          if (a.km == null) return 1;
          if (b.km == null) return -1;
          return a.km - b.km;
        })
    : [];
  const exactGroups = featureFirst([{ label: "", items: exact }], true, "chargers");
  const nearestKm = nearby.find((item) => item.km != null)?.km ?? null;
  const pending = !samePlaceQuery(draft, applied);

  function patchDraft(next: Partial<PlaceQuery>) {
    setDraft((current) => {
      const merged = { ...current, ...next };
      if (next.state !== undefined && next.state !== current.state) merged.city = "";
      return merged;
    });
  }

  function runSearch() {
    setApplied(draft);
  }

  function clearSearch() {
    setDraft(emptyPlaceQuery);
    setApplied(emptyPlaceQuery);
    void navigate({ to: "/chargers", search: {}, replace: true });
  }

  const loaded = Route.useLoaderData();
  const requested = useOpenedItem(search.open, "service", services, loaded?.service, user?.email);
  const openService = requested.item;

  function showService(id: string) {
    setActive({ id, contact: false, flag: false });
    void navigate({ to: "/chargers", search: { ...(applied.state ? { state: applied.state } : {}), open: `service:${id}` }, replace: true });
  }

  function allowContact(id: string) {
    if (readState().user) return true;
    setIntent({ kind: "contact", id });
    void navigate({ to: "/login" });
    return false;
  }

  function closeDialog() {
    setActive(null);
    if (search.open || search.panel) {
      void navigate({ to: "/chargers", search: applied.state ? { state: applied.state } : {}, replace: true });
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
        <h1 className="text-xl font-bold text-accent sm:text-2xl">Charging</h1>
        <p className="mt-1 text-sm text-muted">Businesses that fit a charger at home.</p>
        {notice === "listed" ? (
          <p className="mt-4 rounded-md border border-accent bg-bg px-4 py-3 text-sm" role="status">
            Your ad is live.
            <button type="button" className="feature-btn glow-hover ml-3 min-h-11 px-3 text-sm" onClick={() => setNotice("")}>
              Dismiss
            </button>
          </p>
        ) : null}
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            runSearch();
          }}
        >
          <button
            type="button"
            className="min-h-11 rounded-md border border-border bg-bg px-4 text-sm font-semibold"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            Filter
          </button>
          {filtersOpen ? (
          <div className="mt-3 rounded-md border border-border p-3">
          <p className="text-sm text-muted">No field is required. Choose only what you want, then press Search.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select aria-label="Installer state, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.state} onChange={(event) => patchDraft({ state: event.target.value })}>
              <option value="">All states</option>
              {STATES.map((item) => (
                <option key={item} value={item}>
                  {stateName(item)}
                </option>
              ))}
            </select>
            <select aria-label="Installer city, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.city} onChange={(event) => patchDraft({ city: event.target.value })}>
              <option value="">All cities</option>
              {cities.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <button type="submit" className="glow-hover min-h-11 rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink">
              Search
            </button>
            <button type="button" className="min-h-11 rounded-md px-3 text-sm text-muted" onClick={clearSearch}>
              Clear
            </button>
          </div>
          {pending ? <p className="mt-2 text-xs text-muted">Press Search to use these choices.</p> : null}
          </div>
          ) : null}
        </form>
        <p className="mt-3 text-sm text-muted">{searching ? `${exact.length} ${exact.length === 1 ? "match" : "matches"}` : `${exact.length} installers`}</p>
        {searching && exact.length === 0 ? (
          <p className="mt-4 text-sm font-semibold" role="status">
            No match.
            {nearestKm == null ? "" : nearestKm === 0 ? " Nearest match is in the same area." : ` Nearest match is ${nearestKm} km away.`}
          </p>
        ) : null}
        {exactGroups.map((group) =>
          group.items.length ? (
            <div key={group.label || "matches"} className="mt-4">
              {group.label ? <h2 className="mb-3 text-lg font-semibold">{group.label}</h2> : null}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
                {group.items.map((service) => (
                  <article key={service.id} className="overflow-hidden rounded-md border border-border bg-surface">
                    <button type="button" className="block w-full text-left" onClick={() => showService(service.id)}>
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
            </div>
          ) : null,
        )}
        {nearby.length ? (
          <div className="mt-8 border-t-4 border-fg pt-4">
            <h2 className="text-lg font-semibold">Nearby matches</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
              {nearby.map(({ service, km }) => (
                <article key={service.id} className="overflow-hidden rounded-md border border-border bg-surface">
                  <button type="button" className="block w-full text-left" onClick={() => showService(service.id)}>
                    <TilePhoto src={service.photos.find((photo) => photo.trim())} />
                    <div className="px-3 py-2">
                      <h2 className="line-clamp-1 text-sm font-semibold">{service.name}</h2>
                      {service.note ? <p className="mt-1 line-clamp-1 text-xs text-muted">{service.note}</p> : null}
                      <p className="mt-1 text-xs">{servicePlace(service)}</p>
                      {km != null ? <p className="text-xs text-muted">{km === 0 ? "Same area" : `${km.toLocaleString("en-AU")} km away`}</p> : null}
                    </div>
                  </button>
                </article>
              ))}
            </div>
          </div>
        ) : null}
        {!searching && exact.length === 0 ? <p className="mt-4 text-sm text-muted">No installers listed yet.</p> : null}
        <button type="button" onClick={placeAd} className="glow-hover mt-6 inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-semibold">
          List your business
        </button>
      </main>
      {openService ? (
        <ServiceDialog service={openService} showContact={Boolean(active?.id === openService.id && active.contact)} startFlag={Boolean(active?.id === openService.id && active.flag)} onClose={closeDialog} onContact={() => allowContact(openService.id)} onOpenService={(id) => showService(id)} />
      ) : requested.status === "loading" || requested.status === "missing" ? (
        <OpeningAd status={requested.status} onClose={closeDialog} />
      ) : null}
    </Shell>
  );
}
