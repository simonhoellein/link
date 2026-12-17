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

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=60",
    },
  });
}

async function status() {
  try {
    const response = await fetch(STATUS_SOURCE, { cf: { cacheTtl: 60, cacheEverything: true } });
    if (!response.ok) throw new Error(`upstream ${response.status}`);
    return json(summarize(await response.json()), 200);
  } catch {
    return json({ error: "unavailable" }, 502);
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/status") return status();
    return env.ASSETS.fetch(request);
  },
};
