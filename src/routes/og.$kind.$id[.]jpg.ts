import { createFileRoute } from "@tanstack/react-router";
import { shareImageResponse } from "@/lib/market/share-image";

export const Route = createFileRoute("/og/$kind/$id.jpg")({
  server: {
    handlers: {
      GET: ({ params }) => {
        const raw = String(params["id.jpg"] ?? "");
        return shareImageResponse(params.kind, raw.replace(/\.jpg$/i, ""));
      },
    },
  },
});
