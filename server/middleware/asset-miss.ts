/**
 * A missing /assets file falls through to the server and used to inherit the
 * year-long immutable cache meant for real hashed files. Never store that miss.
 */
export default async function assetMissCache(
  event: { url: URL },
  next: () => unknown | Promise<unknown>,
): Promise<unknown> {
  if (!event.url.pathname.startsWith("/assets/")) return next();
  const result = await next();
  if (!(result instanceof Response)) return result;
  const headers = new Headers(result.headers);
  headers.set("cache-control", "no-store");
  return new Response(result.body, { status: result.status, statusText: result.statusText, headers });
}
