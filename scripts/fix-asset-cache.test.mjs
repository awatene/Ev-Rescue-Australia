import assert from "node:assert/strict";
import { test } from "node:test";
import { rewriteAssetCache } from "./fix-asset-cache.mjs";

test("hashed assets stay cached and a missing asset is not covered by the year-long rule", () => {
  const next = rewriteAssetCache(
    {
      routes: [
        { src: "/assets/(.*)", headers: { "cache-control": "public, max-age=31536000, immutable" } },
        { handle: "filesystem" },
        { src: "/(.*)", dest: "/__server" },
      ],
    },
    ["assets/routes-abc123.js"],
  );
  assert.equal(next.routes.some((route) => route.src === "/assets/(.*)"), false);
  assert.deepEqual(next.routes[0], {
    src: "/assets/routes-abc123\\.js",
    headers: { "cache-control": "public, max-age=31536000, immutable" },
    continue: true,
  });
  assert.equal(next.routes.at(-1).dest, "/__server");
});
