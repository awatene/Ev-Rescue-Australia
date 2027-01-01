import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import suburbs from "@/lib/market/suburbs.json";
import { ALL_CITIES, ALL_STATES, ALL_SUBURBS, AUSTRALIA_WIDE, STATES, stateName } from "@/lib/market/data";

type SuburbRow = [string, number, number];
type SuburbData = Record<string, Record<string, SuburbRow[]>>;
type Spot = { state: string; city: string; suburb: string; lat: number; lng: number };

const DATA = suburbs as SuburbData;

let spots: Spot[] | null = null;

function allSpots() {
  if (spots) return spots;
  const next: Spot[] = [];
  for (const state of Object.keys(DATA)) {
    for (const city of Object.keys(DATA[state])) {
      for (const [suburb, lat, lng] of DATA[state][city]) next.push({ state, city, suburb, lat, lng });
    }
  }
  spots = next;
  return next;
}

function suburbSpot(state: string, city: string, suburb: string) {
  const wanted = suburb.trim().toLowerCase();
  if (!wanted) return null;
  const row = DATA[state]?.[city]?.find((item) => item[0].toLowerCase() === wanted);
  if (row) return { lat: row[1], lng: row[2] };
  const cities = DATA[state];
  if (!cities) return null;
  for (const rows of Object.values(cities)) {
    const match = rows.find((item) => item[0].toLowerCase() === wanted);
    if (match) return { lat: match[1], lng: match[2] };
  }
  return null;
}

function rowsForCity(state: string, city: string) {
  const cities = DATA[state];
  if (!cities || !city || city === ALL_CITIES) return null;
  if (cities[city]?.length) return cities[city];
  const wanted = city.trim().toLowerCase();
  if (!wanted) return null;
  const names = Object.keys(cities);
  const exact = names.find((name) => name.toLowerCase() === wanted);
  if (exact) return cities[exact];
  const starts = names.find((name) => {
    const value = name.toLowerCase();
    return value.startsWith(wanted) || wanted.startsWith(value);
  });
  if (starts) return cities[starts];
  const includes = names.find((name) => name.toLowerCase().includes(wanted));
  return includes ? cities[includes] : null;
}

function cityCentre(state: string, city: string) {
  const rows = rowsForCity(state, city);
  if (!rows?.length) return null;
  const lat = rows.reduce((sum, row) => sum + row[1], 0) / rows.length;
  const lng = rows.reduce((sum, row) => sum + row[2], 0) / rows.length;
  return { lat, lng };
}

function stateFrame(state: string) {
  const cities = DATA[state];
  if (!cities) return null;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  for (const rows of Object.values(cities)) {
    for (const [, lat, lng] of rows) {
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
    }
  }
  if (!Number.isFinite(minLat)) return null;
  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ] as [[number, number], [number, number]];
}

function nearestSpot(lat: number, lng: number) {
  let best = allSpots()[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const spot of allSpots()) {
    const dLat = ((spot.lat - lat) * Math.PI) / 180;
    const dLng = ((spot.lng - lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat * Math.PI) / 180) * Math.cos((spot.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    const km = 2 * 6371 * Math.asin(Math.sqrt(a));
    if (km < bestDistance) {
      best = spot;
      bestDistance = km;
    }
  }
  return best;
}

const RADII = [0, 50, 75, 100, 150, 200];

function nearestRadius(km: number) {
  return RADII.reduce((best, item) => (Math.abs(item - km) < Math.abs(best - km) ? item : best), RADII[2]);
}

function stepRadius(km: number, toward: "in" | "out") {
  const current = nearestRadius(km);
  const index = RADII.indexOf(current);
  const next = toward === "in" ? Math.max(0, index - 1) : Math.min(RADII.length - 1, index + 1);
  return RADII[next];
}

function showArea(
  map: import("leaflet").Map,
  circle: import("leaflet").Circle,
  dot: import("leaflet").CircleMarker,
  state: string,
  city: string,
  suburb: string,
  radiusKm: number,
) {
  const chosen = suburb ? suburbSpot(state, city, suburb) : null;
  const centre = chosen || (city ? cityCentre(state, city) : null);
  const km = nearestRadius(radiusKm);
  if (!centre) {
    map.setView([-25.6, 134.3], 4);
    circle.setStyle({ opacity: 0, fillOpacity: 0 });
    dot.setStyle({ opacity: 0, fillOpacity: 0 });
    return;
  }
  circle.setLatLng([centre.lat, centre.lng]);
  dot.setLatLng([centre.lat, centre.lng]);
  if (km === 0) {
    circle.setRadius(0);
    circle.setStyle({ opacity: 0, fillOpacity: 0 });
    dot.setStyle({ opacity: 1, fillOpacity: 1 });
    map.setView([centre.lat, centre.lng], chosen ? 15 : 11);
    return;
  }
  dot.setStyle({ opacity: 0, fillOpacity: 0 });
  circle.setRadius(km * 1000);
  if (chosen) {
    circle.setStyle({ opacity: 1, fillOpacity: 0.2 });
    map.fitBounds(circle.getBounds(), { padding: [18, 18] });
    return;
  }
  circle.setStyle({ opacity: 0, fillOpacity: 0 });
  map.setView([centre.lat, centre.lng], 10);
}

export function RegionMap({
  state,
  city,
  suburb,
  radius,
  invalid,
  onPick,
  onRadius,
}: {
  state: string;
  city: string;
  suburb: string;
  radius: number;
  invalid?: boolean;
  onPick: (place: { state: string; city: string; suburb: string }) => void;
  onRadius: (km: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const circleRef = useRef<import("leaflet").Circle | null>(null);
  const dotRef = useRef<import("leaflet").CircleMarker | null>(null);
  const onPickRef = useRef(onPick);
  const onRadiusRef = useRef(onRadius);
  const placeRef = useRef({ state, city, suburb, radius });
  const cityRef = useRef(city);
  const applyPickRef = useRef<(place: { state: string; city: string; suburb: string }) => void>(() => {});
  onPickRef.current = onPick;
  onRadiusRef.current = onRadius;
  placeRef.current = { state, city, suburb, radius };
  cityRef.current = city;
  const km = nearestRadius(radius);

  useEffect(() => {
    let dead = false;
    const node = box.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const toward = event.deltaY > 0 ? "out" : "in";
      onRadiusRef.current(stepRadius(placeRef.current.radius, toward));
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    void (async () => {
      const leaflet = await import("leaflet");
      const loaded = leaflet as typeof import("leaflet") & { default?: typeof import("leaflet") };
      if (dead || mapRef.current) return;
      const L = loaded.default?.map ? loaded.default : loaded;
      const map = L.map(node, { scrollWheelZoom: false, zoomControl: false }).setView([-25.6, 134.3], 4);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);
      const circle = L.circle([-25.6, 134.3], {
        radius: nearestRadius(placeRef.current.radius) * 1000,
        color: "#22c55e",
        weight: 2,
        fillColor: "#22c55e",
        fillOpacity: 0,
        opacity: 0,
      }).addTo(map);
      const dot = L.circleMarker([-25.6, 134.3], {
        radius: 8,
        color: "#14532d",
        weight: 2,
        fillColor: "#22c55e",
        fillOpacity: 0,
        opacity: 0,
      }).addTo(map);
      map.on("click", (event) => {
        const next = nearestSpot(event.latlng.lat, event.latlng.lng);
        applyPickRef.current({ state: next.state, city: next.city, suburb: next.suburb });
      });
      mapRef.current = map;
      circleRef.current = circle;
      dotRef.current = dot;
      showArea(map, circle, dot, placeRef.current.state, placeRef.current.city, placeRef.current.suburb, placeRef.current.radius);
      window.setTimeout(() => map.invalidateSize(), 80);
    })();
    return () => {
      dead = true;
      node.removeEventListener("wheel", onWheel);
      mapRef.current?.remove();
      mapRef.current = null;
      circleRef.current = null;
      dotRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const circle = circleRef.current;
    const dot = dotRef.current;
    if (!map || !circle || !dot) return;
    showArea(map, circle, dot, state, city, suburb, radius);
  }, [state, city, suburb, radius]);

  const cities = state === ALL_STATES || state === AUSTRALIA_WIDE ? [ALL_CITIES] : state ? Object.keys(DATA[state] || {}) : [];
  const suburbNames = state && city && city !== ALL_CITIES ? (DATA[state]?.[city] || []).map((row) => row[0]) : [];
  const [open, setOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState(city);
  applyPickRef.current = (place) => {
    cityRef.current = place.city;
    setCityQuery(place.city);
    setCityOpen(false);
    setOpen(false);
    onPick(place);
  };
  useEffect(() => {
    setCityQuery(city);
  }, [city]);
  const query = suburb.trim().toLowerCase();
  const cityText = cityQuery.trim().toLowerCase();
  const cityMatches = [
    ALL_CITIES,
    ...cities
      .filter((name) => name !== ALL_CITIES && (!cityText || name.toLowerCase().includes(cityText)))
      .sort((a, b) => Number(!a.toLowerCase().startsWith(cityText)) - Number(!b.toLowerCase().startsWith(cityText)) || a.localeCompare(b)),
  ].slice(0, 12);
  const matches = [
    ALL_SUBURBS,
    ...suburbNames
      .filter((name) => !query || name.toLowerCase().includes(query))
      .sort((a, b) => Number(!a.toLowerCase().startsWith(query)) - Number(!b.toLowerCase().startsWith(query)) || a.localeCompare(b)),
  ].slice(0, 12);
  const selectClass = (empty: boolean) =>
    `min-h-11 w-full rounded-md border bg-bg px-3 text-sm ${invalid && empty ? "border-danger ring-2 ring-danger" : "border-border"}`;

  return (
    <div className="sm:col-span-2">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm" htmlFor="svc-region">
          <span className="mb-1 block font-medium">State</span>
          <select
            id="svc-region"
            className={selectClass(!state)}
            value={state}
            onChange={(event) => {
              const next = event.target.value || AUSTRALIA_WIDE;
              onPick(next === ALL_STATES || next === AUSTRALIA_WIDE ? { state: next, city: ALL_CITIES, suburb: ALL_SUBURBS } : { state: next, city: "", suburb: "" });
            }}
          >
            {state === AUSTRALIA_WIDE || !state ? (
              <option value={state ? AUSTRALIA_WIDE : ""}>{AUSTRALIA_WIDE}</option>
            ) : (
              <option value={AUSTRALIA_WIDE}>{AUSTRALIA_WIDE}</option>
            )}
            <option value={ALL_STATES}>{ALL_STATES}</option>
            {STATES.map((item) => (
              <option key={item} value={item}>
                {stateName(item)}
              </option>
            ))}
          </select>
        </label>
        <div className="relative block text-sm">
          <label className="mb-1 block font-medium" htmlFor="svc-city">
            City
          </label>
          <input
            id="svc-city"
            className={selectClass(Boolean(state) && !city)}
            value={cityQuery}
            disabled={!state}
            maxLength={60}
            placeholder="All Cities"
            autoComplete="off"
            role="combobox"
            aria-expanded={cityOpen}
            aria-controls="svc-city-list"
            onFocus={() => setCityOpen(true)}
            onBlur={() =>
              window.setTimeout(() => {
                setCityOpen(false);
                setCityQuery(cityRef.current);
              }, 160)
            }
            onChange={(event) => {
              setCityQuery(event.target.value);
              setCityOpen(true);
            }}
          />
          {cityOpen && state ? (
            <ul
              id="svc-city-list"
              role="listbox"
              className="absolute z-[1100] mt-1 max-h-52 w-full overflow-auto rounded-md border border-border bg-bg shadow"
            >
              {cityMatches.map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    role="option"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-surface"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (item === ALL_CITIES) onPick({ state, city: ALL_CITIES, suburb: ALL_SUBURBS });
                      else onPick({ state, city: item, suburb: item === city ? suburb : "" });
                      setCityQuery(item);
                      setCityOpen(false);
                    }}
                  >
                    {item}
                  </button>
                </li>
              ))}
              {cityMatches.length === 0 ? <li className="px-3 py-2 text-sm text-muted">No city matches that</li> : null}
            </ul>
          ) : null}
        </div>
        <div className="relative block text-sm">
          <label className="mb-1 block font-medium" htmlFor="svc-suburb">
            Suburb
          </label>
          <input
            id="svc-suburb"
            className={selectClass(Boolean(city) && !suburb.trim())}
            value={suburb}
            disabled={!city}
            maxLength={60}
            placeholder="All Suburbs"
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            aria-controls="svc-suburb-list"
            onFocus={() => setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 160)}
            onChange={(event) => {
              setOpen(true);
              onPick({ state, city, suburb: event.target.value });
            }}
          />
          {open && city ? (
            <ul
              id="svc-suburb-list"
              role="listbox"
              className="absolute z-[1100] mt-1 max-h-52 w-full overflow-auto rounded-md border border-border bg-bg shadow"
            >
              {matches.map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    role="option"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-surface"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      onPick({ state, city, suburb: item });
                      setOpen(false);
                    }}
                  >
                    {item}
                  </button>
                </li>
              ))}
              {matches.length === 0 ? <li className="px-3 py-2 text-sm text-muted">No suburb matches that</li> : null}
            </ul>
          ) : null}
        </div>
      </div>
      <label className="mt-3 block text-sm" htmlFor="svc-radius">
        <span className="mb-1 block font-medium">Distance</span>
        <select
          id="svc-radius"
          className={selectClass(false)}
          value={km}
          onChange={(event) => onRadius(Number(event.target.value))}
        >
          {RADII.map((item) => (
            <option key={item} value={item}>
              {item} km
            </option>
          ))}
        </select>
      </label>
      <div className="relative mt-2">
        <div
          ref={box}
          className={`region-map h-72 w-full overflow-hidden rounded-md border ${invalid ? "border-danger" : "border-border"}`}
          aria-label={`Map showing a ${km} kilometre radius`}
        />
        <div className="absolute top-2 left-2 z-[1000] grid overflow-hidden rounded border border-neutral-300 bg-white text-black shadow">
          <button
            type="button"
            className="h-8 w-8 text-lg leading-none font-semibold"
            aria-label="Zoom radius in"
            onClick={() => onRadius(stepRadius(km, "in"))}
          >
            +
          </button>
          <button
            type="button"
            className="h-8 w-8 border-t border-neutral-300 text-lg leading-none font-semibold"
            aria-label="Zoom radius out"
            onClick={() => onRadius(stepRadius(km, "out"))}
          >
            −
          </button>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">
        {state === AUSTRALIA_WIDE
          ? "Australia Wide."
          : state === ALL_STATES
          ? "Covers all states."
          : city === ALL_CITIES
            ? `Covers all cities in ${state}.`
            : suburb === ALL_SUBURBS
              ? `Covers all suburbs in ${city}, ${state}.`
              : suburb
                ? `${km} km around ${suburb}, ${city}.`
                : "Type a suburb, or click the map to find it."}
      </p>
    </div>
  );
}

export function RegionPreview({
  state,
  city,
  suburb,
  radius,
  pin = false,
  large = false,
  short = false,
  sites,
}: {
  state: string;
  city: string;
  suburb?: string;
  radius?: number;
  pin?: boolean;
  large?: boolean;
  short?: boolean;
  sites?: readonly { name: string; lat: number; lng: number }[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const km = nearestRadius(radius == null ? 50 : radius);

  useEffect(() => {
    let dead = false;
    const node = box.current;
    if (!node) return;
    let map: import("leaflet").Map | null = null;
    let observer: ResizeObserver | null = null;
    void (async () => {
      const leaflet = await import("leaflet");
      const loaded = leaflet as typeof import("leaflet") & { default?: typeof import("leaflet") };
      if (dead) return;
      const L = loaded.default?.map ? loaded.default : loaded;
      const namedSuburb = suburb && suburb !== ALL_SUBURBS ? suburb : "";
      const point = (namedSuburb && suburbSpot(state, city, namedSuburb)) || cityCentre(state, city);
      const frame = !point && state !== ALL_STATES && state !== AUSTRALIA_WIDE ? stateFrame(state) : null;
      map = L.map(node, {
        scrollWheelZoom: false,
        zoomControl: large && !short,
        dragging: large,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
        attributionControl: false,
      }).setView(point ? [point.lat, point.lng] : [-25.6, 134.3], point ? 9 : 4);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(map);
      let placeMap = () => {
        if (!map) return;
        map.invalidateSize();
      };
      if (sites?.length) {
        const bounds = L.latLngBounds(sites.map((site) => [site.lat, site.lng] as [number, number]));
        for (const site of sites) {
          L.circleMarker([site.lat, site.lng], {
            radius: 4,
            color: "#22c55e",
            weight: 1,
            fillColor: "#22c55e",
            fillOpacity: 0.9,
          })
            .bindTooltip(site.name, { direction: "top" })
            .addTo(map);
        }
        placeMap = () => {
          if (!map) return;
          map.invalidateSize();
          map.fitBounds(bounds, { padding: [10, 10], animate: false });
        };
      } else if (point) {
        const zoom = km === 0 || pin ? (namedSuburb ? 12 : 9) : 8;
        let area: import("leaflet").Circle | null = null;
        L.circleMarker([point.lat, point.lng], {
          radius: 8,
          color: "#22c55e",
          weight: 2,
          fillColor: "#22c55e",
          fillOpacity: 0.9,
        }).addTo(map);
        if (!pin && km > 0) {
          area = L.circle([point.lat, point.lng], {
            radius: km * 1000,
            color: "#22c55e",
            weight: 2,
            fillColor: "#22c55e",
            fillOpacity: 0.2,
          }).addTo(map);
        }
        placeMap = () => {
          if (!map) return;
          map.invalidateSize();
          if (area) map.fitBounds(area.getBounds(), { padding: [12, 12], animate: false });
          else map.setView([point.lat, point.lng], zoom, { animate: false });
        };
      } else if (frame) {
        const bounds = L.latLngBounds(frame);
        placeMap = () => {
          if (!map) return;
          map.invalidateSize();
          map.fitBounds(bounds, { padding: [12, 12], animate: false });
        };
      } else {
        placeMap = () => {
          if (!map) return;
          map.invalidateSize();
          map.setView([-25.6, 134.3], 4, { animate: false });
        };
      }
      placeMap();
      observer = new ResizeObserver(() => placeMap());
      observer.observe(node);
    })();
    return () => {
      dead = true;
      observer?.disconnect();
      map?.remove();
    };
  }, [state, city, suburb, km, pin, large, short, sites]);

  const place = suburb ? `${suburb}, ${city}` : city;
  return (
    <div className={large ? (short ? "mt-2" : "mt-4") : "pointer-events-none mt-3"}>
      <div
        ref={box}
        className={`region-map overflow-hidden rounded-md border border-border ${sites?.length ? "mx-auto h-64 w-full" : large ? (short ? "mx-auto h-44 w-full" : "mx-auto h-52 w-full") : "h-20 w-full"}`}
        aria-label={sites?.length ? `Map showing ${sites.length} Exploren chargers` : pin || km === 0 ? `Map showing ${place}` : `Map showing ${km} kilometres around ${place}`}
      />
      <p className="mt-1 text-[10px] text-muted">© OpenStreetMap</p>
    </div>
  );
}
