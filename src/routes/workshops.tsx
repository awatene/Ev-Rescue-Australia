import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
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

type WorkshopsSearch = { state?: string; trade?: "mechanical" | "panel"; open?: string; panel?: string; notice?: string };

export const Route = createFileRoute("/workshops")({
  loaderDeps: ({ search }) => ({ open: search.open ?? "" }),
  loader: ({ deps }) => openedListing(deps.open, "service"),
  head: ({ loaderData }) => shareHead(loaderData?.card ?? null, "EV and Hybrid mechanics and workshops near you | EV Rescue"),
  validateSearch: (search: Record<string, unknown>): WorkshopsSearch => {
    const next: WorkshopsSearch = {};
    if (typeof search.state === "string" && search.state) next.state = search.state;
    if (search.trade === "mechanical" || search.trade === "panel") next.trade = search.trade;
    if (typeof search.open === "string" && search.open) next.open = search.open;
    if (typeof search.panel === "string" && search.panel) next.panel = search.panel;
    if (typeof search.notice === "string" && search.notice) next.notice = search.notice;
    return next;
  },
  component: WorkshopsPage,
});

type WorkshopQuery = { state: string; city: string; service: string };

const emptyWorkshopQuery: WorkshopQuery = { state: "", city: "", service: "" };

function workshopQueryFromSearch(search: WorkshopsSearch): WorkshopQuery {
  return { state: search.state ?? "", city: "", service: "" };
}

function sameWorkshopQuery(a: WorkshopQuery, b: WorkshopQuery) {
  return a.state === b.state && a.city === b.city && a.service === b.service;
}

function hasWorkshopQuery(query: WorkshopQuery) {
  return Boolean(query.state || query.city || query.service);
}

function WorkshopsPage() {
  const search = Route.useSearch();
  const nested = useRouterState({ select: (state) => state.location.pathname.startsWith("/workshops/") });
  const navigate = useNavigate();
  const { services, user } = useMarket();
  const [draft, setDraft] = useState<WorkshopQuery>(() => workshopQueryFromSearch(search));
  const [applied, setApplied] = useState<WorkshopQuery>(() => workshopQueryFromSearch(search));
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

  const cities = useMemo(() => {
    const fromAds = services.filter((service) => coversState(service.state, draft.state) && service.city !== ALL_CITIES).map((service) => service.city);
    const known = draft.state ? (CITIES[draft.state] ?? []) : Object.values(CITIES).flat();
    return [...new Set([...known, ...fromAds])].sort();
  }, [services, draft.state]);

  const pool = services.filter((service) => {
    if (!isPublicAd(service) || service.serviceType === "Charger" || service.serviceType === "Battery") return false;
    if (search.trade === "mechanical") return service.serviceType === "Mechanical" || service.serviceType === "Both";
    if (search.trade === "panel") return service.serviceType === "Panel" || service.serviceType === "Both";
    return true;
  });
  const typeOk = (service: (typeof pool)[number]) => {
    if (!applied.service) return true;
    if (applied.service === "Mechanical") return service.serviceType === "Mechanical" || service.serviceType === "Both";
    if (applied.service === "Panel") return service.serviceType === "Panel" || service.serviceType === "Both";
    if (applied.service === "Both") return service.serviceType === "Both";
    return true;
  };
  const searching = hasWorkshopQuery(applied);
  const isMatch = (service: (typeof pool)[number]) => {
    if (!coversState(service.state, applied.state)) return false;
    if (!coversCity(service.city, applied.city)) return false;
    return typeOk(service);
  };
  const exact = searching ? pool.filter(isMatch) : pool;
  const origin = applied.city || applied.state ? { state: applied.state, city: applied.city } : null;
  const nearby = searching
    ? pool
        .filter((service) => !isMatch(service))
        .map((service) => ({ service, km: origin && !isNationwide(service.state) ? kilometresBetween(origin, { state: service.state, city: service.city }) : null }))
        .sort((a, b) => {
          if (a.km == null && b.km == null) return 0;
          if (a.km == null) return 1;
          if (b.km == null) return -1;
          return a.km - b.km;
        })
    : [];
  const exactGroups = featureFirst([{ label: "", items: exact }], true, "workshops");
  const nearestKm = nearby.find((item) => item.km != null)?.km ?? null;
  const pending = !sameWorkshopQuery(draft, applied);

  function patchDraft(next: Partial<WorkshopQuery>) {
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
    const next = emptyWorkshopQuery;
    setDraft(next);
    setApplied(next);
    void navigate({ to: "/workshops", search: search.trade ? { trade: search.trade } : {}, replace: true });
  }

  const loaded = Route.useLoaderData();
  const requested = useOpenedItem(search.open, "service", services, loaded?.service, user?.email);
  const openService = requested.item;

  function showService(id: string) {
    setActive({ id, contact: false, flag: false });
    void navigate({
      to: "/workshops",
      search: { ...(applied.state ? { state: applied.state } : {}), ...(search.trade ? { trade: search.trade } : {}), open: `service:${id}` },
      replace: true,
    });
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
      void navigate({
        to: "/workshops",
        search: { ...(applied.state ? { state: applied.state } : {}), ...(search.trade ? { trade: search.trade } : {}) },
        replace: true,
      });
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

  return nested ? (
    <Outlet />
  ) : (
    <Shell>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-xl font-bold text-accent sm:text-2xl">
          {search.trade === "panel" ? "Panel repair for electric vehicles" : search.trade === "mechanical" ? "Mechanical repair for electric vehicles" : "EV and Hybrid mechanics and workshops near you"}
        </h1>
        <p className="mt-1 text-sm text-muted">Mechanical specialists and panel repairers who work on electric vehicles.</p>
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
            <select aria-label="Service state, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.state} onChange={(event) => patchDraft({ state: event.target.value })}>
              <option value="">All states</option>
              {STATES.map((item) => (
                <option key={item} value={item}>
                  {stateName(item)}
                </option>
              ))}
            </select>
            <select aria-label="Service city, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.city} onChange={(event) => patchDraft({ city: event.target.value })}>
              <option value="">All cities</option>
              {cities.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select aria-label="Service options, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.service} onChange={(event) => patchDraft({ service: event.target.value })}>
              <option value="">All services</option>
              <option value="Mechanical">Mechanical</option>
              <option value="Panel">Panel repair</option>
              <option value="Both">Mechanical + Panel</option>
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
        <p className="mt-3 text-sm text-muted">{searching ? `${exact.length} ${exact.length === 1 ? "match" : "matches"}` : `${exact.length} workshops`}</p>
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
                      <TilePhoto src={service.photos.find((photo) => photo.trim())} fit="contain" />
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
                    <TilePhoto src={service.photos.find((photo) => photo.trim())} fit="contain" />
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
        {!searching && exact.length === 0 ? <p className="mt-4 text-sm text-muted">No workshops listed yet.</p> : null}
        <button type="button" onClick={placeAd} className="glow-hover mt-6 inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-semibold">
          List your workshop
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
