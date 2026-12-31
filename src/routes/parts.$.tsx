import { createFileRoute, notFound } from "@tanstack/react-router";
import { JsonLd } from "@/components/json-ld";
import { SearchCard, SearchScreen } from "@/components/search-screen";
import { partListSchema } from "@/lib/market/schema";
import { listListings } from "@/lib/market/listings";
import { withListedParts } from "@/lib/market/listed-parts";
import { citySlugSet, filterParts, parseVehiclePath, partDescription, partTitle, type ListingRows } from "@/lib/market/search-pages";
import { money } from "@/lib/market/data";

async function rows(): Promise<ListingRows> {
  try {
    return await listListings();
  } catch {
    return { cars: [], parts: [], services: [] };
  }
}

export const Route = createFileRoute("/parts/$")({
  loader: async ({ params }) => {
    const splat = (params._splat ?? "").trim();
    if (!splat) return { title: "Used EV parts and batteries", description: "Used electric and hybrid parts and batteries from Australian wreckers.", parts: [] };
    const data = await rows();
    const query = parseVehiclePath(params._splat ?? "", citySlugSet(data));
    if (!query) throw notFound();
    const parts = filterParts(withListedParts(data.parts), query);
    return { title: partTitle(query, parts), description: partDescription(query, parts), parts };
  },
  head: ({ loaderData, params }) => {
    if (!params._splat?.trim()) return { meta: [] };
    return {
      meta: [
        { title: `${loaderData?.title ?? "Parts"} | EV Rescue` },
        { name: "description", content: loaderData?.description || "Used electric and hybrid parts and batteries from Australian wreckers." },
        ...(loaderData && loaderData.parts.length === 0 ? [{ name: "robots", content: "noindex" }] : []),
      ],
    };
  },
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
          price={money(part.price)}
          summary={part.description}
          suburb={part.city}
        />
      ))}
    </SearchScreen>
    </>
  );
}
