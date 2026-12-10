import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const BLANKET = "/assets/(.*)";

export function escapeRoute(path) {
  return path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function walk(dir, root = dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) files.push(...walk(full, root));
    else files.push(relative(root, full).replaceAll("\\", "/"));
  }
  return files;
}

export function rewriteAssetCache(config, assetPaths) {
  const fileRoutes = assetPaths.map((file) => ({
    src: `/${escapeRoute(file)}`,
    headers: { "cache-control": "public, max-age=31536000, immutable" },
    continue: true,
  }));
  return {
    ...config,
    routes: [...fileRoutes, ...(config.routes || []).filter((route) => route.src !== BLANKET)],
  };
}

export function fixAssetCache(root = process.cwd()) {
  const configPath = join(root, ".vercel/output/config.json");
  const assetsDir = join(root, ".vercel/output/static/assets");
  if (!existsSync(configPath) || !existsSync(assetsDir)) return false;
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  const next = rewriteAssetCache(config, walk(assetsDir).map((file) => `assets/${file}`));
  writeFileSync(configPath, `${JSON.stringify(next, null, 2)}\n`);
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const wrote = fixAssetCache();
  if (!wrote) {
    console.error("fix-asset-cache: .vercel/output was not found, so nothing was changed.");
    process.exit(1);
  }
  console.log("fix-asset-cache: missing /assets files will no longer be cached for a year.");
}
