import { createFileRoute, notFound } from "@tanstack/react-router";
import { JsonLd } from "@/components/json-ld";
import { SearchCard, SearchScreen } from "@/components/search-screen";
import { carListSchema } from "@/lib/market/schema";
import { listListings } from "@/lib/market/listings";
import { citySlugSet, ebikeTitle, filterCars, parseVehiclePath, type ListingRows } from "@/lib/market/search-pages";

async function rows(): Promise<ListingRows> {
  try {
    return await listListings();
  } catch {
    return { cars: [], parts: [], services: [] };
  }
}

export const Route = createFileRoute("/ebikes/$")({
  loader: async ({ params }) => {
    const data = await rows();
    const query = parseVehiclePath(params._splat ?? "", citySlugSet(data));
    if (!query) throw notFound();
    const bikes = filterCars(data.cars, query, true);
    return { title: ebikeTitle(query, bikes), bikes };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "E-Bikes"} | EV Rescue` },
      ...(loaderData && loaderData.bikes.length === 0 ? [{ name: "robots", content: "noindex" }] : []),
    ],
  }),
  component: EbikesSearchPage,
});

function EbikesSearchPage() {
  const { title, bikes } = Route.useLoaderData();
  return (
    <>
      <JsonLd data={carListSchema(title, bikes, "/ebikes")} />
      <SearchScreen title={title} count={bikes.length} noun="e-bikes">
      {bikes.map((bike) => (
        <SearchCard
          key={bike.id}
          to="/ebikes"
          open={`car:${bike.id}`}
          image={bike.photos[0]}
          title={`${bike.year} ${bike.make} ${bike.model}`}
          detail={`${bike.city}, ${bike.state}`}
          price={bike.price}
        />
      ))}
    </SearchScreen>
    </>
  );
}
