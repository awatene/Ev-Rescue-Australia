import { createFileRoute } from "@tanstack/react-router";
import { shareImageResponse } from "@/lib/market/share-image";

export const Route = createFileRoute("/share-photo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const open = new URL(request.url).searchParams.get("open") ?? "";
        const split = open.indexOf(":");
        const kind = split > 0 ? open.slice(0, split) : "";
        const id = split > 0 ? open.slice(split + 1) : "";
        return shareImageResponse(kind, id);
      },
    },
  },
});
