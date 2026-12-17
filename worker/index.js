// Serves the static site and a small /api/status summary of the public Uptime Kuma page.
// Uptime Kuma sends no CORS headers, so the browser cannot read it directly.

const STATUS_SOURCE = "https://status.shoellein.de/api/status-page/heartbeat/shoellein";

// Uptime Kuma heartbeat states
const DOWN = 0;
const UP = 1;
const MAINTENANCE = 3;

export function summarize(data) {
  let up = 0;
  let down = 0;
  let maintenance = 0;
  for (const beats of Object.values(data?.heartbeatList ?? {})) {
    if (!Array.isArray(beats) || beats.length === 0) continue;
    const { status } = beats[beats.length - 1];
    if (status === UP) up++;
    else if (status === DOWN) down++;
    else if (status === MAINTENANCE) maintenance++;
  }
  return { up, down, maintenance, total: up + down + maintenance };
}

const CACHE_SECONDS = 60;
const UPSTREAM_TIMEOUT_MS = 8000;

function json(body, status, cacheControl) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cacheControl,
    },
  });
}

// The small summary is cached with the Cache API instead of caching the large upstream body
async function status(request, ctx) {
  const cache = request.method === "GET" ? globalThis.caches?.default : undefined;
  // Always cache under the same URL, so query strings cannot bypass the cache and hit the status server
  const cacheRequest = new Request(new URL("/api/status", request.url));
  const cached = await cache?.match(cacheRequest).catch(() => undefined);
  if (cached) return cached;

  try {
    const upstream = await fetch(STATUS_SOURCE, {
      headers: { accept: "application/json" },
      // A redirect means a Cloudflare rule answered instead of Uptime Kuma; report it rather than parsing HTML
      redirect: "manual",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      throw new Error(`upstream redirected with ${upstream.status} to ${upstream.headers.get("location")}`);
    }
    if (!upstream.ok) throw new Error(`upstream responded with ${upstream.status}`);
    const response = json(summarize(await upstream.json()), 200, `public, max-age=${CACHE_SECONDS}`);
    if (cache) {
      const stored = cache.put(cacheRequest, response.clone()).catch((error) => console.error("status cache put failed", error));
      if (ctx) ctx.waitUntil(stored);
      else await stored;
    }
    return response;
  } catch (error) {
    console.error("status fetch failed", error);
    return json({ error: "unavailable" }, 502, "no-store");
  }
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/status") return status(request, ctx);
    return env.ASSETS.fetch(request);
  },
};
