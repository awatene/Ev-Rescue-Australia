import { createFileRoute, notFound } from "@tanstack/react-router";
import { SearchCard, SearchScreen } from "@/components/search-screen";
import { listListings } from "@/lib/market/listings";
import { filterServices, parseStatePath, workshopTitle, type ListingRows } from "@/lib/market/search-pages";

async function rows(): Promise<ListingRows> {
  try {
    return await listListings();
  } catch {
    return { cars: [], parts: [], services: [] };
  }
}

export const Route = createFileRoute("/workshops/$")({
  loader: async ({ params }) => {
    const state = parseStatePath(params._splat ?? "");
    if (!state) throw notFound();
    const services = filterServices((await rows()).services, state);
    return { title: workshopTitle(state), services };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.title ?? "Workshops"} | EV Rescue` },
      ...(loaderData && loaderData.services.length === 0 ? [{ name: "robots", content: "noindex" }] : []),
    ],
  }),
  component: WorkshopsSearchPage,
});

function WorkshopsSearchPage() {
  const { title, services } = Route.useLoaderData();
  return (
    <SearchScreen title={title} count={services.length} noun="workshops">
      {services.map((service) => (
        <SearchCard
          key={service.id}
          to="/workshops"
          open={`service:${service.id}`}
          image={service.photos[0]}
          title={service.name}
          detail={`${service.serviceType} · ${service.city}, ${service.state}`}
        />
      ))}
    </SearchScreen>
  );
}
