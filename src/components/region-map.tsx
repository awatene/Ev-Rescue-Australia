import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

type Place = { state: string; city: string; lat: number; lng: number };

const PLACES: Place[] = [
  { state: "QLD", city: "Brisbane", lat: -27.4698, lng: 153.0251 },
  { state: "QLD", city: "Gold Coast", lat: -28.0167, lng: 153.4 },
  { state: "QLD", city: "Sunshine Coast", lat: -26.65, lng: 153.0667 },
  { state: "QLD", city: "Townsville", lat: -19.259, lng: 146.8169 },
  { state: "QLD", city: "Cairns", lat: -16.9186, lng: 145.7781 },
  { state: "QLD", city: "Toowoomba", lat: -27.5598, lng: 151.9507 },
  { state: "NSW", city: "Sydney", lat: -33.8688, lng: 151.2093 },
  { state: "NSW", city: "Newcastle", lat: -32.9283, lng: 151.7817 },
  { state: "NSW", city: "Wollongong", lat: -34.4278, lng: 150.8931 },
  { state: "NSW", city: "Central Coast", lat: -33.4267, lng: 151.3417 },
  { state: "NSW", city: "Albury", lat: -36.0737, lng: 146.9135 },
  { state: "VIC", city: "Melbourne", lat: -37.8136, lng: 144.9631 },
  { state: "VIC", city: "Geelong", lat: -38.1499, lng: 144.3617 },
  { state: "VIC", city: "Ballarat", lat: -37.5622, lng: 143.8503 },
  { state: "VIC", city: "Bendigo", lat: -36.757, lng: 144.2794 },
  { state: "SA", city: "Adelaide", lat: -34.9285, lng: 138.6007 },
  { state: "SA", city: "Mount Gambier", lat: -37.8292, lng: 140.7828 },
  { state: "WA", city: "Perth", lat: -31.9523, lng: 115.8613 },
  { state: "WA", city: "Fremantle", lat: -32.0569, lng: 115.7439 },
  { state: "WA", city: "Bunbury", lat: -33.3271, lng: 115.6414 },
  { state: "TAS", city: "Hobart", lat: -42.8821, lng: 147.3272 },
  { state: "TAS", city: "Launceston", lat: -41.4332, lng: 147.1441 },
  { state: "ACT", city: "Canberra", lat: -35.2809, lng: 149.13 },
  { state: "NT", city: "Darwin", lat: -12.4634, lng: 130.8456 },
  { state: "NT", city: "Alice Springs", lat: -23.698, lng: 133.8807 },
];

function placeFor(state: string, city: string) {
  return PLACES.find((place) => place.state === state && place.city === city);
}

function nearestPlace(lat: number, lng: number) {
  let best = PLACES[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const place of PLACES) {
    const dLat = ((place.lat - lat) * Math.PI) / 180;
    const dLng = ((place.lng - lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat * Math.PI) / 180) * Math.cos((place.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    const km = 2 * 6371 * Math.asin(Math.sqrt(a));
    if (km < bestDistance) {
      best = place;
      bestDistance = km;
    }
  }
  return best;
}

export function RegionMap({
  state,
  city,
  invalid,
  onPick,
}: {
  state: string;
  city: string;
  invalid?: boolean;
  onPick: (place: { state: string; city: string }) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const circleRef = useRef<import("leaflet").Circle | null>(null);
  const onPickRef = useRef(onPick);
  const placeRef = useRef({ state, city });
  onPickRef.current = onPick;
  placeRef.current = { state, city };

  useEffect(() => {
    let dead = false;
    const node = box.current;
    if (!node) return;
    void (async () => {
      const leaflet = await import("leaflet");
      const loaded = leaflet as typeof import("leaflet") & { default?: typeof import("leaflet") };
      if (dead || mapRef.current) return;
      const L = loaded.default?.map ? loaded.default : loaded;
      const chosen = placeFor(placeRef.current.state, placeRef.current.city);
      const map = L.map(node, { scrollWheelZoom: false }).setView(chosen ? [chosen.lat, chosen.lng] : [-25.6, 134.3], chosen ? 9 : 4);
      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: "&copy; OpenStreetMap &copy; CARTO",
        subdomains: "abcd",
        maxZoom: 19,
      }).addTo(map);
      const circle = L.circle(chosen ? [chosen.lat, chosen.lng] : [-25.6, 134.3], {
        radius: 50000,
        color: "#22c55e",
        weight: 2,
        fillColor: "#22c55e",
        fillOpacity: chosen ? 0.2 : 0,
        opacity: chosen ? 1 : 0,
      }).addTo(map);
      if (chosen) map.fitBounds(circle.getBounds(), { padding: [18, 18] });
      map.on("click", (event) => {
        const next = nearestPlace(event.latlng.lat, event.latlng.lng);
        onPickRef.current({ state: next.state, city: next.city });
      });
      mapRef.current = map;
      circleRef.current = circle;
      window.setTimeout(() => map.invalidateSize(), 80);
    })();
    return () => {
      dead = true;
      mapRef.current?.remove();
      mapRef.current = null;
      circleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const place = placeFor(state, city);
    const map = mapRef.current;
    const circle = circleRef.current;
    if (!place || !map || !circle) return;
    circle.setLatLng([place.lat, place.lng]);
    circle.setStyle({ opacity: 1, fillOpacity: 0.2 });
    map.fitBounds(circle.getBounds(), { padding: [18, 18] });
  }, [state, city]);

  const value = state && city ? `${state}|${city}` : "";

  return (
    <div className="sm:col-span-2">
      <label className="block text-sm" htmlFor="svc-region">
        <span className="mb-1 block font-medium">Region</span>
        <select
          id="svc-region"
          className={`min-h-11 w-full rounded-md border bg-bg px-3 text-sm ${invalid ? "border-danger ring-2 ring-danger" : "border-border"}`}
          value={value}
          onChange={(event) => {
            const [nextState, nextCity] = event.target.value.split("|");
            if (nextState && nextCity) onPick({ state: nextState, city: nextCity });
          }}
        >
          <option value="">Choose a city</option>
          {PLACES.map((place) => (
            <option key={`${place.state}-${place.city}`} value={`${place.state}|${place.city}`}>
              {place.city}, {place.state}
            </option>
          ))}
        </select>
      </label>
      <div
        ref={box}
        className={`mt-2 h-72 w-full overflow-hidden rounded-md border ${invalid ? "border-danger" : "border-border"}`}
        aria-label="Map showing a 50 kilometre radius"
      />
      <p className="mt-1 text-xs text-muted">
        {city ? `50 km around ${city}, ${state}.` : "The green circle is a 50 km radius. Tap the map or choose a city."}
      </p>
    </div>
  );
}
