import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { TilePhoto } from "@/components/car-art";
import { Shell } from "@/components/shell";
import { CarDialog, OpeningAd } from "@/components/ad-dialog";
import { WriteOffTag } from "@/components/write-off-tag";
import { useMarket } from "@/components/market-provider";
import { readState, setIntent } from "@/lib/market/store";
import { ALL_CITIES, ALL_STATES, AUSTRALIA_WIDE, CITIES, MAKES, MODELS_BY_MAKE, PRICE_OPTIONS, STATES, coversCity, coversState, isEbikeCar, isNationwide, isPublicAd, kmLabel, money, stateName, vehicleDrive, vehicleName } from "@/lib/market/data";
import { featureFirst } from "@/lib/market/widen";
import { kilometresBetween } from "@/lib/market/distance";
import { openedListing, shareHead } from "@/lib/market/share-preview";
import { useOpenedItem } from "@/lib/market/use-open-listing";
import type { Car } from "@/lib/market/types";

type CarsSearch = { state?: string; drive?: "electric" | "hybrid"; open?: string; panel?: string; notice?: string };

export const Route = createFileRoute("/cars")({
  loaderDeps: ({ search }) => ({ open: search.open ?? "" }),
  loader: ({ deps }) => openedListing(deps.open, "car"),
  head: ({ loaderData }) => shareHead(loaderData?.card ?? null, "Used electric and hybrid vehicles for sale in Australia | EV Rescue"),
  validateSearch: (search: Record<string, unknown>): CarsSearch => {
    const next: CarsSearch = {};
    if (typeof search.state === "string" && search.state) next.state = search.state;
    if (search.drive === "electric" || search.drive === "hybrid") next.drive = search.drive;
    if (typeof search.open === "string" && search.open) next.open = search.open;
    if (typeof search.panel === "string" && search.panel) next.panel = search.panel;
    if (typeof search.notice === "string" && search.notice) next.notice = search.notice;
    return next;
  },
  component: CarsPage,
});

function isVehicle(car: { ebike?: boolean; id: string; review?: string }) {
  return isPublicAd(car) && !isEbikeCar(car);
}

type CarQuery = {
  make: string;
  model: string;
  state: string;
  city: string;
  price: string;
  writeoff: boolean;
};

const emptyQuery: CarQuery = { make: "", model: "", state: "", city: "", price: "", writeoff: false };

function sameQuery(a: CarQuery, b: CarQuery) {
  return a.make === b.make && a.model === b.model && a.state === b.state && a.city === b.city && a.price === b.price && a.writeoff === b.writeoff;
}

function hasQuery(query: CarQuery) {
  return Boolean(query.make || query.model || query.state || query.city || query.price || query.writeoff);
}

function CarCard({ car, onOpen, away }: { car: Car; onOpen: () => void; away?: number | null }) {
  return (
    <article className="overflow-hidden rounded-md border border-border bg-surface">
      <button type="button" className="block w-full text-left" onClick={onOpen}>
        <div className="relative">
          <TilePhoto src={car.photos.find((photo) => photo.trim())} make={car.make} />
          {car.writeoff ? <WriteOffTag className="absolute top-2 left-2" /> : null}
        </div>
        <div className="px-3 py-2">
          <h2 className="line-clamp-1 text-sm font-semibold">{vehicleName(car)}</h2>
          <p className="mt-1 text-sm font-semibold text-accent">{money(car.price)}</p>
          <p className="mt-1 text-xs text-muted">{car.ebike || car.id.startsWith("ebike-") ? `${new Intl.NumberFormat("en-AU").format(car.km)} hours` : kmLabel(car.km)}</p>
          {car.note ? <p className="mt-1 line-clamp-1 text-xs text-muted">{car.note}</p> : null}
          <p className="mt-1 text-xs">{isNationwide(car.state) ? (car.state === AUSTRALIA_WIDE ? AUSTRALIA_WIDE : ALL_STATES) : `${car.city}, ${stateName(car.state)}`}</p>
          {away != null ? <p className="text-xs text-muted">{away === 0 ? "Same area" : `${away.toLocaleString("en-AU")} km away`}</p> : null}
        </div>
      </button>
    </article>
  );
}

function CarsPage() {
  const search = Route.useSearch();
  const nested = useRouterState({ select: (state) => state.location.pathname.startsWith("/cars/") });
  const navigate = useNavigate();
  const { cars, user } = useMarket();
  const [draft, setDraft] = useState<CarQuery>({ ...emptyQuery, state: search.state ?? "" });
  const [applied, setApplied] = useState<CarQuery>({ ...emptyQuery, state: search.state ?? "" });
  const [notice, setNotice] = useState(search.notice ?? "");
  const [active, setActive] = useState<{ id: string; message: boolean; lookup: boolean; report: boolean; flag: boolean } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setNotice(search.notice ?? "");
  }, [search.notice]);

  useEffect(() => {
    if (!search.state) return;
    setDraft((current) => ({ ...current, state: search.state ?? "" }));
    setApplied((current) => ({ ...current, state: search.state ?? "" }));
  }, [search.state]);

  useEffect(() => {
    if (!search.open?.startsWith("car:")) return;
    const id = search.open.slice(4);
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

  const makes = useMemo(() => [...new Set([...MAKES, ...cars.filter(isVehicle).map((car) => car.make)])].sort(), [cars]);
  const models = useMemo(() => {
    const listed = cars.filter((car) => isVehicle(car) && (!draft.make || car.make === draft.make)).map((car) => car.model);
    const known = draft.make ? (MODELS_BY_MAKE[draft.make] ?? []) : Object.values(MODELS_BY_MAKE).flat();
    return [...new Set([...known, ...listed])].sort();
  }, [cars, draft.make]);
  const carCities = useMemo(() => {
    const fromAds = cars.filter((car) => isVehicle(car) && coversState(car.state, draft.state) && car.city !== ALL_CITIES).map((car) => car.city);
    const known = draft.state ? (CITIES[draft.state] ?? []) : Object.values(CITIES).flat();
    return [...new Set([...known, ...fromAds])].sort();
  }, [cars, draft.state]);

  const pool = cars.filter((car) => isVehicle(car) && (!search.drive || vehicleDrive(car) === search.drive));
  const searching = hasQuery(applied);
  const isMatch = (car: (typeof pool)[number]) => {
    if (applied.make && car.make !== applied.make) return false;
    if (applied.model && car.model !== applied.model) return false;
    if (!coversState(car.state, applied.state)) return false;
    if (!coversCity(car.city, applied.city)) return false;
    if (applied.price && car.price > Number(applied.price)) return false;
    if (applied.writeoff && !car.writeoff) return false;
    return true;
  };
  const exact = searching ? pool.filter(isMatch) : pool;
  const origin = applied.city || applied.state ? { state: applied.state, city: applied.city } : null;
  const nearby = searching
    ? pool
        .filter((car) => !isMatch(car))
        .map((car) => ({ car, km: origin && !isNationwide(car.state) ? kilometresBetween(origin, { state: car.state, city: car.city }) : null }))
        .sort((a, b) => {
          if (a.km == null && b.km == null) return 0;
          if (a.km == null) return 1;
          if (b.km == null) return -1;
          return a.km - b.km;
        })
    : [];
  const exactGroups = featureFirst([{ label: "", items: exact }], true, "cars");
  const nearestKm = nearby.find((item) => item.km != null)?.km ?? null;
  const pending = !sameQuery(draft, applied);

  function patchDraft(next: Partial<CarQuery>) {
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
    setDraft(emptyQuery);
    setApplied(emptyQuery);
    void navigate({ to: "/cars", search: search.drive ? { drive: search.drive } : {}, replace: true });
  }

  const loaded = Route.useLoaderData();
  const requested = useOpenedItem(search.open, "car", cars, loaded?.car, user?.email);
  const openCar = requested.item;

  function showCar(id: string) {
    setActive({ id, message: false, lookup: false, report: false, flag: false });
    void navigate({
      to: "/cars",
      search: { ...(applied.state ? { state: applied.state } : {}), ...(search.drive ? { drive: search.drive } : {}), open: `car:${id}` },
      replace: true,
    });
  }

  function allowMessage(id: string) {
    if (readState().user) return true;
    setIntent({ kind: "message", target: "car", id });
    void navigate({ to: "/login" });
    return false;
  }

  function closeDialog() {
    setActive(null);
    if (search.open || search.panel) {
      void navigate({ to: "/cars", search: { ...(applied.state ? { state: applied.state } : {}), ...(search.drive ? { drive: search.drive } : {}) }, replace: true });
    }
  }

  return nested ? (
    <Outlet />
  ) : (
    <Shell>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-xl font-bold text-accent sm:text-2xl">
          {search.drive === "hybrid"
            ? "Used hybrid vehicles for sale in Australia"
            : search.drive === "electric"
              ? "Used electric vehicles for sale in Australia"
              : "Used electric and hybrid vehicles for sale in Australia"}
        </h1>
        <p className="mt-1 text-sm text-muted">Private sellers and dealers. Open a car for battery, motor and parts facts.</p>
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
            <select
              aria-label="Make, optional"
              className="min-h-11 rounded-md border border-border bg-bg px-3"
              value={draft.make}
              onChange={(event) => patchDraft({ make: event.target.value })}
            >
              <option value="">All makes</option>
              {makes.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select aria-label="Model, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.model} onChange={(event) => patchDraft({ model: event.target.value })}>
              <option value="">All models</option>
              {models.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select aria-label="State, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.state} onChange={(event) => patchDraft({ state: event.target.value })}>
              <option value="">All states</option>
              {STATES.map((item) => (
                <option key={item} value={item}>
                  {stateName(item)}
                </option>
              ))}
            </select>
            <select aria-label="City, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.city} onChange={(event) => patchDraft({ city: event.target.value })}>
              <option value="">All cities</option>
              {carCities.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select aria-label="Maximum price, optional" className="min-h-11 rounded-md border border-border bg-bg px-3" value={draft.price} onChange={(event) => patchDraft({ price: event.target.value })}>
              {PRICE_OPTIONS.map((item) => (
                <option key={item.label} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <label className="flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm">
              <input type="checkbox" checked={draft.writeoff} onChange={(event) => patchDraft({ writeoff: event.target.checked })} />
              Repaired write off <span className="font-semibold text-accent">value</span>
            </label>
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
        <p className="mt-3 text-sm text-muted">{searching ? `${exact.length} ${exact.length === 1 ? "match" : "matches"}` : `${exact.length} vehicles`}</p>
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
                {group.items.map((car) => (
                  <CarCard key={car.id} car={car} onOpen={() => showCar(car.id)} />
                ))}
              </div>
            </div>
          ) : null,
        )}
        {nearby.length ? (
          <div className="mt-8 border-t-4 border-fg pt-4">
            <h2 className="text-lg font-semibold">Nearby matches</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
              {nearby.map(({ car, km }) => (
                <CarCard key={car.id} car={car} away={km} onOpen={() => showCar(car.id)} />
              ))}
            </div>
          </div>
        ) : null}
        {!searching && exact.length === 0 ? <p className="mt-4 text-sm text-muted">No EVs listed yet.</p> : null}
      </main>
      {openCar ? (
        <CarDialog
          car={openCar}
          startMessage={Boolean(active?.id === openCar.id && active.message)}
          startLookup={Boolean(active?.id === openCar.id && active.lookup)}
          startReport={Boolean(active?.id === openCar.id && active.report)}
          startFlag={Boolean(active?.id === openCar.id && active.flag)}
          onClose={closeDialog}
          onMessage={() => allowMessage(openCar.id)}
          onOpenPart={(id) => {
            void navigate({ to: "/parts", search: { open: `part:${id}` } });
          }}
          onOpenCar={(id) => showCar(id)}
        />
      ) : requested.status === "loading" || requested.status === "missing" ? (
        <OpeningAd status={requested.status} onClose={closeDialog} />
      ) : null}
    </Shell>
  );
}
