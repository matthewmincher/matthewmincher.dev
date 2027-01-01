import {
  parseReadingSummary,
  parseStoredReading,
  type StoredReading,
} from "./data/reading";

declare const caches: CacheStorage & { default: Cache };

interface Env {
  LASTFM_API_KEY: string;
  INFLUXDB_TOKEN: string;
  INFLUXDB_ORG: string;
  TRAINS: Fetcher;
  READING?: KVNamespace;
  READING_UPDATE_TOKEN?: string;
}

const LASTFM_USER = "matthewmincher";
const LASTFM_API_BASE = "https://ws.audioscrobbler.com/2.0/";
const CACHE_TTL_SECONDS = 120;

const INFLUXDB_URL = "https://eu-central-1-1.aws.cloud2.influxdata.com";
const INFLUXDB_BUCKET = "home-climate";

// Home Assistant entities that were renamed: old ID -> current ID.
// History recorded under the old ID is merged into the current one.
const ENTITY_ALIASES: Record<string, string> = {
  bedroom_temperature: "bedroom_bedroom_temperature",
};

const RANGE_CONFIG: Record<
  string,
  {
    fluxRange: string;
    aggregate?: string;
    cacheTTL: number;
    compareRange?: string;
    compareStop?: string;
  }
> = {
  "1h": {
    fluxRange: "-1h",
    aggregate: "5m",
    cacheTTL: 300,
    compareRange: "-25h",
    compareStop: "-24h",
  },
  "24h": {
    fluxRange: "-24h",
    aggregate: "10m",
    cacheTTL: 600,
    compareRange: "-48h",
    compareStop: "-24h",
  },
  "7d": {
    fluxRange: "-7d",
    aggregate: "30m",
    cacheTTL: 1800,
    compareRange: "-14d",
    compareStop: "-7d",
  },
  "30d": {
    fluxRange: "-30d",
    aggregate: "1h",
    cacheTTL: 3600,
    compareRange: "-60d",
    compareStop: "-30d",
  },
};

interface ClimateDataPoint {
  time: string;
  entityId: string;
  deviceClass: string;
  value: number;
}

interface ForecastData {
  temperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  uvIndex: number | null;
  condition: string | null;
  time: string | null;
}

function buildFluxQuery(range: string, start: string, stop?: string): string {
  const config = RANGE_CONFIG[range];
  const stopClause = stop ? `, stop: ${stop}` : "";

  let query = `from(bucket: "${INFLUXDB_BUCKET}")
  |> range(start: ${start}${stopClause})
  |> filter(fn: (r) => r._field == "value")
  |> filter(fn: (r) => r._measurement == "°C" or r._measurement == "%" or r._measurement == "ppm")
  |> filter(fn: (r) => r.domain == "sensor")`;

  if (config.aggregate) {
    query += `\n  |> aggregateWindow(every: ${config.aggregate}, fn: mean, createEmpty: false)`;
  }

  return query;
}

function buildForecastQuery(): string {
  return `from(bucket: "${INFLUXDB_BUCKET}")
  |> range(start: -24h)
  |> filter(fn: (r) => r.entity_id == "forecast_home")
  |> filter(fn: (r) => r.domain == "weather")
  |> filter(fn: (r) => r._field == "temperature" or r._field == "humidity" or r._field == "wind_speed" or r._field == "uv_index" or r._field == "state")
  |> last()`;
}

function parseForecastCSV(csv: string): ForecastData {
  const lines = csv.split("\n");
  const forecast: ForecastData = {
    temperature: null,
    humidity: null,
    windSpeed: null,
    uvIndex: null,
    condition: null,
    time: null,
  };
  let headers: string[] = [];

  for (const line of lines) {
    if (line.startsWith("#") || line.trim() === "") {
      if (line.trim() === "") headers = [];
      continue;
    }

    const values = line.split(",");

    if (headers.length === 0) {
      headers = values.map((h) => h.trim());
      continue;
    }

    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = values[i]?.trim() ?? "";
    });

    const field = row["_field"];
    const value = row["_value"];
    const time = row["_time"];

    if (time) forecast.time = time;

    switch (field) {
      case "temperature":
        forecast.temperature = parseFloat(value);
        break;
      case "humidity":
        forecast.humidity = parseFloat(value);
        break;
      case "wind_speed":
        forecast.windSpeed = parseFloat(value);
        break;
      case "uv_index":
        forecast.uvIndex = parseFloat(value);
        break;
      case "state":
        forecast.condition = value;
        break;
    }
  }

  return forecast;
}

function parseFluxCSV(csv: string): ClimateDataPoint[] {
  const lines = csv.split("\n");
  const points: ClimateDataPoint[] = [];
  let headers: string[] = [];

  for (const line of lines) {
    if (line.startsWith("#") || line.trim() === "") {
      if (line.trim() === "") headers = [];
      continue;
    }

    const values = line.split(",");

    if (headers.length === 0) {
      headers = values.map((h) => h.trim());
      continue;
    }

    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = values[i]?.trim() ?? "";
    });

    const time = row["_time"];
    const value = parseFloat(row["_value"]);
    const rawEntityId = row["entity_id"];
    const entityId = ENTITY_ALIASES[rawEntityId] ?? rawEntityId;
    const measurement = row["_measurement"];
    const deviceClass =
      measurement === "°C"
        ? "temperature"
        : measurement === "%"
          ? "humidity"
          : measurement === "ppm"
            ? "co2"
            : null;

    if (time && !isNaN(value) && entityId && deviceClass) {
      points.push({ time, entityId, deviceClass, value });
    }
  }

  return points;
}

async function queryInfluxDB(env: Env, query: string): Promise<string> {
  const url = `${INFLUXDB_URL}/api/v2/query?org=${encodeURIComponent(env.INFLUXDB_ORG)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Token ${env.INFLUXDB_TOKEN}`,
      "Content-Type": "application/vnd.flux",
      Accept: "application/csv",
    },
    body: query,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      `InfluxDB query failed (${res.status}): ${body.slice(0, 200)}`,
    );
  }

  return res.text();
}

async function handleClimate(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url);
  const range = url.searchParams.get("range") || "24h";
  const compare = url.searchParams.get("compare") === "true";

  const cache = caches.default;
  const normalizedUrl = new URL(url.pathname, url.origin);
  normalizedUrl.searchParams.set("range", range);
  if (compare) normalizedUrl.searchParams.set("compare", "true");
  const cacheKey = new Request(normalizedUrl.toString());

  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const config = RANGE_CONFIG[range];
  if (!config) {
    return Response.json({ error: "Invalid range" }, { status: 400 });
  }

  if (!env.INFLUXDB_TOKEN || !env.INFLUXDB_ORG) {
    return Response.json(
      {
        error: "InfluxDB not configured",
        detail: `token=${!!env.INFLUXDB_TOKEN}, org=${!!env.INFLUXDB_ORG}`,
      },
      { status: 503 },
    );
  }

  try {
    const currentQuery = buildFluxQuery(range, config.fluxRange);
    const previousQuery =
      compare && config.compareRange && config.compareStop
        ? buildFluxQuery(range, config.compareRange, config.compareStop)
        : null;

    const [currentCSV, previousCSV] = await Promise.all([
      queryInfluxDB(env, currentQuery),
      previousQuery ? queryInfluxDB(env, previousQuery) : Promise.resolve(null),
    ]);

    const current = parseFluxCSV(currentCSV);
    const previous = previousCSV ? parseFluxCSV(previousCSV) : null;

    const body = JSON.stringify({ current, previous });
    const response = new Response(body, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": `public, max-age=0, s-maxage=${config.cacheTTL}`,
      },
    });

    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return Response.json(
      { error: "Failed to fetch climate data", detail: message },
      { status: 502 },
    );
  }
}

async function handleForecast(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url);
  const cache = caches.default;
  const cacheKey = new Request(new URL(url.pathname, url.origin).toString());

  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  if (!env.INFLUXDB_TOKEN || !env.INFLUXDB_ORG) {
    return Response.json({ error: "InfluxDB not configured" }, { status: 503 });
  }

  try {
    const query = buildForecastQuery();
    const csv = await queryInfluxDB(env, query);
    const forecast = parseForecastCSV(csv);

    const body = JSON.stringify(forecast);
    const response = new Response(body, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=0, s-maxage=3600",
      },
    });

    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    return Response.json(
      { error: "Failed to fetch forecast", detail: message },
      { status: 502 },
    );
  }
}

async function handleLastfm(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url);
  const cache = caches.default;
  const cacheKey = new Request(new URL(url.pathname, url.origin).toString());

  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const apiKey = env.LASTFM_API_KEY;
  if (!apiKey) {
    return Response.json({ tracks: [] });
  }

  const apiUrl = `${LASTFM_API_BASE}?method=user.getrecenttracks&user=${LASTFM_USER}&api_key=${apiKey}&format=json&limit=10`;

  try {
    const res = await fetch(apiUrl);
    if (!res.ok) {
      return Response.json({ tracks: [] });
    }

    const data: any = await res.json();
    const rawTracks = data.recenttracks?.track ?? [];

    const tracks = rawTracks.slice(0, 10).map((track: any) => {
      const images = track.image;
      const extralarge = Array.isArray(images)
        ? images.find((img: any) => img.size === "extralarge")
        : null;
      const imageUrl =
        extralarge?.["#text"] ||
        (Array.isArray(images) ? images[images.length - 1]?.["#text"] : null) ||
        null;

      return {
        name: track.name,
        artist: track.artist["#text"],
        nowPlaying: track["@attr"]?.nowplaying === "true",
        timestamp: track.date ? parseInt(track.date.uts, 10) : null,
        imageUrl,
      };
    });

    const response = new Response(JSON.stringify({ tracks }), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": `public, max-age=0, s-maxage=${CACHE_TTL_SECONDS}`,
      },
    });

    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch {
    return Response.json({ tracks: [] });
  }
}

const READING_KEY = "latest";
const READING_MAX_BYTES = 4096;

// Compares hashes, so the time taken says nothing about the token itself.
async function tokensMatch(given: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all(
    [given, expected].map((value) =>
      crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
  );
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}

async function handleReading(env: Env): Promise<Response> {
  const stored = await env.READING?.get(READING_KEY);
  const reading = stored ? parseStoredReading(JSON.parse(stored)) : null;
  if (!reading) {
    return Response.json({ error: "No reading data" }, { status: 404 });
  }
  return Response.json(reading, {
    headers: { "Cache-Control": "public, max-age=0" },
  });
}

async function handleReadingUpdate(
  request: Request,
  env: Env,
): Promise<Response> {
  if (!env.READING || !env.READING_UPDATE_TOKEN) {
    return Response.json({ error: "Reading not configured" }, { status: 503 });
  }

  const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
  if (!token || !(await tokensMatch(token, env.READING_UPDATE_TOKEN))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.text();
  if (body.length > READING_MAX_BYTES) {
    return Response.json({ error: "Too large" }, { status: 413 });
  }

  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const summary = parseReadingSummary(value);
  if (!summary) {
    return Response.json({ error: "Invalid reading data" }, { status: 400 });
  }

  const stored: StoredReading = {
    ...summary,
    updatedAt: new Date().toISOString(),
  };
  await env.READING.put(READING_KEY, JSON.stringify(stored));
  return Response.json(stored);
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/lastfm" && request.method === "GET") {
      return handleLastfm(request, env, ctx);
    }

    if (pathname === "/api/climate" && request.method === "GET") {
      return handleClimate(request, env, ctx);
    }

    if (pathname === "/api/forecast" && request.method === "GET") {
      return handleForecast(request, env, ctx);
    }

    if (pathname === "/api/trains" && request.method === "GET") {
      return env.TRAINS.fetch(request);
    }

    if (pathname === "/api/reading" && request.method === "GET") {
      return handleReading(env);
    }

    if (pathname === "/api/reading" && request.method === "PUT") {
      return handleReadingUpdate(request, env);
    }

    return new Response("Not Found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
