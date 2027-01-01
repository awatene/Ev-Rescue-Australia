import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { TilePhoto } from "@/components/car-art";
import { Shell } from "@/components/shell";
import { OpeningAd, PartDialog } from "@/components/ad-dialog";
import { useMarket } from "@/components/market-provider";
import { readState, setIntent } from "@/lib/market/store";
import { ALL_CITIES, ALL_STATES, AUSTRALIA_WIDE, CITIES, MAKES, MODELS_BY_MAKE, STATES, coversCity, coversState, isNationwide, isPublicAd, money, partCondition, stateName } from "@/lib/market/data";
import { featureFirst } from "@/lib/market/widen";
import { kilometresBetween } from "@/lib/market/distance";
import { openedListing, shareHead } from "@/lib/market/share-preview";
import { useOpenedItem } from "@/lib/market/use-open-listing";

type PartsSearch = { state?: string; make?: string; model?: string; condition?: "used" | "new"; open?: string; panel?: string; notice?: string };

export const Route = createFileRoute("/parts")({
  loaderDeps: ({ search }) => ({ open: search.open ?? "" }),
  loader: ({ deps }) => openedListing(deps.open, "part"),
  head: ({ loaderData }) => shareHead(loaderData?.card ?? null, "Used EV parts and batteries | EV Rescue"),
  validateSearch: (search: Record<string, unknown>): PartsSearch => {
    const next: PartsSearch = {};
    if (typeof search.state === "string" && search.state) next.state = search.state;
    if (typeof search.make === "string" && search.make) next.make = search.make;
    if (typeof search.model === "string" && search.model) next.model = search.model;
    if (search.condition === "used") next.condition = "used";
    if (typeof search.open === "string" && search.open) next.open = search.open;
    if (typeof search.panel === "string" && search.panel) next.panel = search.panel;
    if (typeof search.notice === "string" && search.notice) next.notice = search.notice;
    return next;
  },
  component: PartsPage,
});

type PartQuery = { make: string; model: string; state: string; city: string };

const emptyPartQuery: PartQuery = { make: "", model: "", state: "", city: "" };

function partQueryFromSearch(search: PartsSearch): PartQuery {
  return { make: search.make ?? "", model: search.model ?? "", state: search.state ?? "", city: "" };
}

function samePartQuery(a: PartQuery, b: PartQuery) {
  return a.make === b.make && a.model === b.model && a.state === b.state && a.city === b.city;
}

function hasPartQuery(query: PartQuery) {
  return Boolean(query.make || query.model || query.state || query.city);
}

function PartsPage() {
  const search = Route.useSearch();
  const nested = useRouterState({ select: (state) => state.location.pathname.startsWith("/parts/") });
  const navigate = useNavigate();
  const { parts, user } = useMarket();
  const [draft, setDraft] = useState<PartQuery>(() => partQueryFromSearch(search));
  const [applied, setApplied] = useState<PartQuery>(() => partQueryFromSearch(search));
  const [notice, setNotice] = useState(search.notice ?? "");
  const [active, setActive] = useState<{ id: string; message: boolean; lookup: boolean; report: boolean; flag: boolean } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const next = partQueryFromSearch(search);
    setDraft(next);
    setApplied(next);
    setNotice(search.notice ?? "");
  }, [search.state, search.make, search.model, search.notice]);

  useEffect(() => {
    if (!search.open?.startsWith("part:")) return;
    const id = search.open.slice(5);
    if (!id) return;
    const signedIn = Boolean(readState().user);
    setActive({
      id,
      message: search.panel === "message" && signedIn,
      lookup: search.panel === "battery" && signedIn,
      report: search.panel === "report" && signedIn,
      flag: search.panel === "flag" && signedIn,
    });
  }, [search.open, search.panel, user]);

  const makes = useMemo(() => [...new Set([...MAKES, ...parts.map((part) => part.make)])].sort(), [parts]);
  const models = useMemo(() => {
    const listed = parts.filter((part) => !draft.make || part.make === draft.make).map((part) => part.model);
    const known = draft.make ? (MODELS_BY_MAKE[draft.make] ?? []) : Object.values(MODELS_BY_MAKE).flat();
    return [...new Set([...known, ...listed])].sort();
  }, [parts, draft.make]);
  const cities = useMemo(() => {
    const fromAds = parts.filter((part) => coversState(part.state, draft.state) && part.city !== ALL_CITIES).map((part) => part.city);
    const known = draft.state ? (CITIES[draft.state] ?? []) : Object.values(CITIES).flat();
    return [...new Set([...known, ...fromAds])].sort();
  }, [parts, draft.state]);

  const pool = parts.filter((part) => isPublicAd(part) && partCondition(part) !== "new");
  const searching = hasPartQuery(applied);
  const isMatch = (part: (typeof pool)[number]) => {
    if (applied.make && part.make !== applied.make) return false;
    if (applied.model && part.model !== applied.model) return false;
    if (!coversState(part.state, applied.state)) return false;
    if (!coversCity(part.city, applied.city)) return false;
    return true;
  };
  const exact = searching ? pool.filter(isMatch) : pool;
  const origin = applied.city || applied.state ? { state: applied.state, city: applied.city } : null;
  const nearby = searching
    ? pool
        .filter((part) => !isMatch(part))
        .map((part) => ({ part, km: origin && !isNationwide(part.state) ? kilometresBetween(origin, { state: part.state, city: part.city }) : null }))
        .sort((a, b) => {
          if (a.km == null && b.km == null) return 0;
          if (a.km == null) return 1;
          if (b.km == null) return -1;
          return a.km - b.km;
        })
    : [];
  const exactGroups = featureFirst([{ label: "", items: exact }], true, "parts");
  const nearestKm = nearby.find((item) => item.km != null)?.km ?? null;
  const pending = !samePartQuery(draft, applied);

  function patchDraft(next: Partial<PartQuery>) {
    setDraft((current) => {
      const merged = { ...current, ...next };
      if (next.make !== undefined && next.make !== current.make) merged.model = "";
      if (next.state !== undefined && next.state !== current.state) merged.city = "";
      return merged;
    });
  }

  function runSearch() {
    setApplied(draft);
  }

  function clearSearch() {
    setDraft(emptyPartQuery);
    setApplied(emptyPartQuery);
    void navigate({ to: "/parts", search: search.condition ? { condition: search.condition } : {}, replace: true });
  }

  const loaded = Route.useLoaderData();
  const requested = useOpenedItem(search.open, "part", parts, loaded?.part, user?.email);
  const openPart = requested.item;

  function showPart(id: string) {
    setActive({ id, message: false, lookup: false, report: false, flag: false });
    void navigate({
      to: "/parts",
      search: {
        ...(applied.state ? { state: applied.state } : {}),
        ...(applied.make ? { make: applied.make } : {}),
        ...(applied.model ? { model: applied.model } : {}),
        ...(search.condition ? { condition: search.condition } : {}),
        open: `part:${id}`,
      },
      replace: true,
    });
  }

  function allowMessage(id: string) {
    if (readState().user) return true;
    setIntent({ kind: "message", target: "part", id });
    void navigate({ to: "/login" });
    return false;
  }

  function closeDialog() {
    setActive(null);
    if (search.open || search.panel) {
      void navigate({
        to: "/parts",
        search: {
          ...(applied.state ? { state: applied.state } : {}),
          ...(applied.make ? { make: applied.make } : {}),
          ...(applied.model ? { model: applied.model } : {}),
          ...(search.condition ? { condition: search.condition } : {}),
        },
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
        <h1 className="text-xl font-bold text-accent sm:text-2xl">Used EV parts and batteries</h1>
        <p className="mt-1 text-sm text-muted">Spare parts from sellers across Australia. Open a part for the details.</p>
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
            <select aria-label="Parts make, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.make} onChange={(event) => patchDraft({ make: event.target.value })}>
              <option value="">All makes</option>
              {makes.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select aria-label="Parts model, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.model} onChange={(event) => patchDraft({ model: event.target.value })}>
              <option value="">All models</option>
              {models.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select aria-label="Parts state, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.state} onChange={(event) => patchDraft({ state: event.target.value })}>
              <option value="">All states</option>
              {STATES.map((item) => (
                <option key={item} value={item}>
                  {stateName(item)}
                </option>
              ))}
            </select>
            <select aria-label="Parts city, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.city} onChange={(event) => patchDraft({ city: event.target.value })}>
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
        <p className="mt-3 text-sm text-muted">{searching ? `${exact.length} ${exact.length === 1 ? "match" : "matches"}` : `${exact.length} parts`}</p>
        <p className="mt-2 text-sm">
          <Link to="/parts/$" params={{ _splat: "tesla" }} className="font-semibold text-accent underline">
            Tesla parts
          </Link>
        </p>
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
                {group.items.map((part) => (
                  <article key={part.id} className="overflow-hidden rounded-md border border-border bg-surface">
                    <button type="button" className="block w-full text-left" onClick={() => showPart(part.id)}>
                      <TilePhoto src={part.photos.find((photo) => photo.trim())} make={part.make} />
                      <div className="px-3 py-2">
                        <h2 className="line-clamp-1 text-sm font-semibold">{part.title}</h2>
                        <p className="mt-1 text-sm font-semibold text-accent">{money(part.price)}</p>
                        {part.description ? <p className="mt-1 line-clamp-1 text-xs text-muted">{part.description}</p> : null}
                        <p className="mt-1 text-xs">{isNationwide(part.state) ? (part.state === AUSTRALIA_WIDE ? AUSTRALIA_WIDE : ALL_STATES) : `${part.city}, ${stateName(part.state)}`}</p>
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
              {nearby.map(({ part, km }) => (
                <article key={part.id} className="overflow-hidden rounded-md border border-border bg-surface">
                  <button type="button" className="block w-full text-left" onClick={() => showPart(part.id)}>
                    <TilePhoto src={part.photos.find((photo) => photo.trim())} make={part.make} />
                    <div className="px-3 py-2">
                      <h2 className="line-clamp-1 text-sm font-semibold">{part.title}</h2>
                      <p className="mt-1 text-sm font-semibold text-accent">{money(part.price)}</p>
                      {part.description ? <p className="mt-1 line-clamp-1 text-xs text-muted">{part.description}</p> : null}
                      <p className="mt-1 text-xs">{isNationwide(part.state) ? (part.state === AUSTRALIA_WIDE ? AUSTRALIA_WIDE : ALL_STATES) : `${part.city}, ${stateName(part.state)}`}</p>
                      {km != null ? <p className="text-xs text-muted">{km === 0 ? "Same area" : `${km.toLocaleString("en-AU")} km away`}</p> : null}
                    </div>
                  </button>
                </article>
              ))}
            </div>
          </div>
        ) : null}
        {!searching && exact.length === 0 ? <p className="mt-4 text-sm text-muted">No parts listed yet.</p> : null}
        <button type="button" onClick={placeAd} className="glow-hover mt-6 inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-semibold">
          List your parts
        </button>
      </main>
      {openPart ? (
        <PartDialog
          part={openPart}
          startMessage={Boolean(active?.id === openPart.id && active.message)}
          startLookup={Boolean(active?.id === openPart.id && active.lookup)}
          startFlag={Boolean(active?.id === openPart.id && active.flag)}
          onClose={closeDialog}
          onMessage={() => allowMessage(openPart.id)}
          onOpenPart={(id) => showPart(id)}
        />
      ) : requested.status === "loading" || requested.status === "missing" ? (
        <OpeningAd status={requested.status} onClose={closeDialog} />
      ) : null}
    </Shell>
  );
}
