import { createFileRoute, notFound } from "@tanstack/react-router";
import { JsonLd } from "@/components/json-ld";
import { SearchCard, SearchScreen } from "@/components/search-screen";
import { partListSchema } from "@/lib/market/schema";
import { listListings } from "@/lib/market/listings";
import { citySlugSet, filterParts, parseVehiclePath, partTitle, type ListingRows } from "@/lib/market/search-pages";

async function rows(): Promise<ListingRows> {
  try {
    return await listListings();
  } catch {
    return { cars: [], parts: [], services: [] };
  }
}

export const Route = createFileRoute("/parts/$")({
  loader: async ({ params }) => {
    const data = await rows();
    const query = parseVehiclePath(params._splat ?? "", citySlugSet(data));
    if (!query) throw notFound();
    const parts = filterParts(data.parts, query);
    return { title: partTitle(query, parts), parts };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Parts"} | EV Rescue` },
      ...(loaderData && loaderData.parts.length === 0 ? [{ name: "robots", content: "noindex" }] : []),
    ],
  }),
  component: PartsSearchPage,
});

function PartsSearchPage() {
  const { title, parts } = Route.useLoaderData();
  return (
    <>
      <JsonLd data={partListSchema(title, parts)} />
      <SearchScreen title={title} count={parts.length} noun="parts">
      {parts.map((part) => (
        <SearchCard
          key={part.id}
          to="/parts"
          open={`part:${part.id}`}
          image={part.photos[0]}
          title={part.title}
          detail={`${part.make} ${part.model} · ${part.city}, ${part.state}`}
          price={part.price}
        />
      ))}
    </SearchScreen>
    </>
  );
}
