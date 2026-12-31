import { createFileRoute, notFound } from "@tanstack/react-router";
import { JsonLd } from "@/components/json-ld";
import { SearchCard, SearchScreen } from "@/components/search-screen";
import { workshopListSchema } from "@/lib/market/schema";
import { withBoschWorkshops } from "@/lib/market/bosch-stores";
import { listListings } from "@/lib/market/listings";
import { withLocalEvWorkshops } from "@/lib/market/local-ev-stores";
import { withMycarStores } from "@/lib/market/mycar-stores";
import { withRepcoWorkshops } from "@/lib/market/repco-stores";
import { citySlugSet, filterServices, parseWorkshopPath, workshopTitle, type ListingRows } from "@/lib/market/search-pages";
import type { Service } from "@/lib/market/types";

async function rows(): Promise<ListingRows> {
  try {
    return await listListings();
  } catch {
    return { cars: [], parts: [], services: [] };
  }
}

function workshopList(services: Service[]) {
  return withLocalEvWorkshops(withBoschWorkshops(withRepcoWorkshops(withMycarStores(services)))).filter((service) => {
    if (service.id === "exploren" || service.note.startsWith("Public EV charging network run by EVSE.")) return false;
    if (service.serviceType === "Charger" || service.serviceType === "Battery") return false;
    const site = service.website?.trim() ?? "";
    return site.startsWith("http://") || site.startsWith("https://");
  });
}

export const Route = createFileRoute("/workshops/$")({
  loader: async ({ params }) => {
    const splat = (params._splat ?? "").trim();
    if (!splat) return { title: "EV and Hybrid mechanics and workshops near you", services: [] };
    const data = await rows();
    const place = parseWorkshopPath(params._splat ?? "", citySlugSet(data));
    if (!place) throw notFound();
    const services = filterServices(workshopList(data.services), place);
    return { title: workshopTitle(place, services), services };
  },
  head: ({ loaderData, params }) => {
    if (!params._splat?.trim()) return { meta: [] };
    return {
      meta: [
        { title: `${loaderData?.title ?? "Workshops"} | EV Rescue` },
        ...(loaderData && loaderData.services.length === 0 ? [{ name: "robots", content: "noindex" }] : []),
      ],
    };
  },
  component: WorkshopsSearchPage,
});

function WorkshopsSearchPage() {
  const { title, services } = Route.useLoaderData();
  return (
    <>
      <JsonLd data={workshopListSchema(title, services)} />
      <SearchScreen title={title} count={services.length} noun="workshops">
      {services.map((service) => (
        <SearchCard
          key={service.id}
          to="/workshops"
          open={`service:${service.id}`}
          image={service.photos[0]}
          title={service.name}
          summary={service.note}
          suburb={service.suburb || service.city}
        />
      ))}
    </SearchScreen>
    </>
  );
}
