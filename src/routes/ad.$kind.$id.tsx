import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CarDialog, PartDialog, ServiceDialog } from "@/components/ad-dialog";
import { Shell } from "@/components/shell";
import { serviceHome } from "@/lib/market/data";
import { openAd, shareHead } from "@/lib/market/share-preview";
import { readState, setIntent } from "@/lib/market/store";

export const Route = createFileRoute("/ad/$kind/$id")({
  loader: ({ params }) => openAd(params.kind, params.id),
  head: ({ loaderData }) => shareHead(loaderData?.card ?? null, "EV Rescue Australia"),
  component: AdPage,
});

function AdPage() {
  const data = Route.useLoaderData();
  const navigate = useNavigate();

  function close() {
    if (data.part) void navigate({ to: "/parts" });
    else if (data.service) void navigate({ to: serviceHome(data.service.serviceType) });
    else void navigate({ to: "/cars" });
  }

  function allowMessage(target: "car" | "part", id: string) {
    if (readState().user) return true;
    setIntent({ kind: "message", target, id });
    void navigate({ to: "/login" });
    return false;
  }

  function allowContact(id: string) {
    if (readState().user) return true;
    setIntent({ kind: "contact", id });
    void navigate({ to: "/login" });
    return false;
  }

  if (!data.car && !data.part && !data.service) {
    return (
      <Shell>
        <main className="mx-auto max-w-3xl px-4 py-10">
          <p className="text-sm">This ad is no longer listed.</p>
          <button type="button" className="mt-4 min-h-11 rounded-md border border-border px-4 text-sm font-semibold" onClick={close}>
            Back
          </button>
        </main>
      </Shell>
    );
  }

  return (
    <Shell>
      {data.car ? (
        <CarDialog
          car={data.car}
          startMessage={false}
          onClose={close}
          onMessage={() => allowMessage("car", data.car!.id)}
          onOpenPart={(id) => void navigate({ to: "/ad/$kind/$id", params: { kind: "part", id } })}
          onOpenCar={(id) => void navigate({ to: "/ad/$kind/$id", params: { kind: "car", id } })}
        />
      ) : null}
      {data.part ? (
        <PartDialog part={data.part} startMessage={false} onClose={close} onMessage={() => allowMessage("part", data.part!.id)} onOpenPart={(id) => void navigate({ to: "/ad/$kind/$id", params: { kind: "part", id } })} />
      ) : null}
      {data.service ? (
        <ServiceDialog
          service={data.service}
          showContact={false}
          onClose={close}
          onContact={() => allowContact(data.service!.id)}
          onOpenService={(id) => void navigate({ to: "/ad/$kind/$id", params: { kind: "service", id } })}
        />
      ) : null}
    </Shell>
  );
}
