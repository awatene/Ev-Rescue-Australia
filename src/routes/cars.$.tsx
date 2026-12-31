import { createFileRoute, notFound } from "@tanstack/react-router";
import { JsonLd } from "@/components/json-ld";
import { SearchCard, SearchScreen } from "@/components/search-screen";
import { carListSchema, SITE_ORIGIN } from "@/lib/market/schema";
import { listListings } from "@/lib/market/listings";
import { withListedCars } from "@/lib/market/listed-cars";
import { carDescription, carTitle, citySlugSet, filterCars, parseVehiclePath, type ListingRows } from "@/lib/market/search-pages";
import { money, vehicleName } from "@/lib/market/data";

async function rows(): Promise<ListingRows> {
  try {
    return await listListings();
  } catch {
    return { cars: [], parts: [], services: [] };
  }
}

export const Route = createFileRoute("/cars/$")({
  loader: async ({ params }) => {
    const splat = (params._splat ?? "").trim();
    if (!splat) return { title: "Used electric and hybrid vehicles for sale in Australia", description: "", canonical: "", cars: [] };
    const data = await rows();
    const query = parseVehiclePath(params._splat ?? "", citySlugSet(data));
    if (!query) throw notFound();
    const cars = filterCars(withListedCars(data.cars), query, false);
    const modelY = query.make === "tesla" && (query.model === "model-y" || query.model?.startsWith("model-y-"));
    return {
      title: carTitle(query, cars),
      description: carDescription(query, cars),
      canonical: modelY ? `${SITE_ORIGIN}/cars/tesla/model-y` : "",
      cars,
    };
  },
  head: ({ loaderData, params }) => {
    if (!params._splat?.trim()) return { meta: [] };
    return {
      meta: [
        { title: `${loaderData?.title ?? "Vehicles"} | EV Rescue` },
        ...(loaderData?.description ? [{ name: "description", content: loaderData.description }] : []),
        ...(loaderData && loaderData.cars.length === 0 ? [{ name: "robots", content: "noindex" }] : []),
      ],
      links: loaderData?.canonical ? [{ rel: "canonical", href: loaderData.canonical }] : [],
    };
  },
  component: CarsSearchPage,
});

function CarsSearchPage() {
  const { title, cars } = Route.useLoaderData();
  return (
    <>
      <JsonLd data={carListSchema(title, cars, "/cars")} />
      <SearchScreen title={title} count={cars.length} noun="vehicles">
      {cars.map((car) => (
        <SearchCard
          key={car.id}
          to="/cars"
          open={`car:${car.id}`}
          image={car.photos[0]}
          title={vehicleName(car)}
          price={money(car.price)}
          summary={car.note}
          suburb={car.city}
        />
      ))}
    </SearchScreen>
    </>
  );
}
