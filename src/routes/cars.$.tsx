import { createFileRoute, notFound } from "@tanstack/react-router";
import { JsonLd } from "@/components/json-ld";
import { SearchCard, SearchScreen } from "@/components/search-screen";
import { carListSchema } from "@/lib/market/schema";
import { listListings } from "@/lib/market/listings";
import { carTitle, citySlugSet, filterCars, parseVehiclePath, type ListingRows } from "@/lib/market/search-pages";

async function rows(): Promise<ListingRows> {
  try {
    return await listListings();
  } catch {
    return { cars: [], parts: [], services: [] };
  }
}

export const Route = createFileRoute("/cars/$")({
  loader: async ({ params }) => {
    const data = await rows();
    const query = parseVehiclePath(params._splat ?? "", citySlugSet(data));
    if (!query) throw notFound();
    const cars = filterCars(data.cars, query, false);
    return { title: carTitle(query, cars), cars };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Vehicles"} | EV Rescue` },
      ...(loaderData && loaderData.cars.length === 0 ? [{ name: "robots", content: "noindex" }] : []),
    ],
  }),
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
          title={`${car.year} ${car.make} ${car.model}`}
          detail={`${car.city}, ${car.state}`}
          price={car.price}
        />
      ))}
    </SearchScreen>
    </>
  );
}
