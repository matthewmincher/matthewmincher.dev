import { useState, useEffect, useMemo } from "react";
import { Icon } from "@iconify/react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const RANGES = ["1h", "24h", "7d", "30d"] as const;
type Range = (typeof RANGES)[number];

const RANGE_LABELS: Record<Range, string> = {
  "1h": "1 Hour",
  "24h": "24 Hours",
  "7d": "7 Days",
  "30d": "30 Days",
};

interface ClimateDataPoint {
  time: string;
  entityId: string;
  deviceClass: string;
  value: number;
}

interface RoomConfig {
  id: string;
  label: string;
  tempEntityId: string;
  humidityEntityId: string;
  co2EntityId?: string;
  color: string;
}

interface FloorConfig {
  label: string;
  rooms: RoomConfig[];
}

const FLOORS: FloorConfig[] = [
  {
    label: "Upstairs",
    rooms: [
      {
        id: "study",
        label: "Study",
        tempEntityId: "study_temperature",
        humidityEntityId: "study_humidity",
        co2EntityId: "alpstuga_air_quality_monitor_carbon_dioxide",
        color: "#059669",
      },
      {
        id: "bedroom",
        label: "Bedroom",
        tempEntityId: "bedroom_bedroom_temperature",
        humidityEntityId: "bedroom_humidity",
        color: "#0891b2",
      },
    ],
  },
  {
    label: "Downstairs",
    rooms: [
      {
        id: "lounge",
        label: "Living Room",
        tempEntityId: "lounge_temperature",
        humidityEntityId: "lounge_humidity",
        color: "#7c3aed",
      },
    ],
  },
];

interface ForecastData {
  temperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  uvIndex: number | null;
  condition: string | null;
  time: string | null;
}

const CONDITION_CONFIG: Record<string, { label: string; icon: string }> = {
  sunny: { label: "Sunny", icon: "meteocons:clear-day-fill" },
  "clear-night": { label: "Clear", icon: "meteocons:clear-night-fill" },
  partlycloudy: { label: "Partly Cloudy", icon: "meteocons:partly-cloudy-day-fill" },
  cloudy: { label: "Cloudy", icon: "meteocons:overcast-fill" },
  fog: { label: "Fog", icon: "meteocons:fog-fill" },
  rainy: { label: "Rainy", icon: "meteocons:rain-fill" },
  pouring: { label: "Heavy Rain", icon: "meteocons:overcast-rain-fill" },
  snowy: { label: "Snowy", icon: "meteocons:snow-fill" },
  "snowy-rainy": { label: "Sleet", icon: "meteocons:sleet-fill" },
  lightning: { label: "Thunderstorm", icon: "meteocons:thunderstorms-fill" },
  "lightning-rainy": { label: "Thunderstorm", icon: "meteocons:thunderstorms-fill" },
  hail: { label: "Hail", icon: "meteocons:hail-fill" },
  windy: { label: "Windy", icon: "meteocons:wind-fill" },
  "windy-variant": { label: "Windy", icon: "meteocons:wind-fill" },
  exceptional: { label: "Exceptional", icon: "meteocons:extreme-fill" },
};

interface ChartDataPoint {
  time: number;
  value: number | null;
  prevValue: number | null;
}

function findClosestTime(
  timeMap: Map<number, ChartDataPoint>,
  target: number,
): number | null {
  let closest: number | null = null;
  let minDiff = Infinity;
  for (const t of timeMap.keys()) {
    const diff = Math.abs(t - target);
    if (diff < minDiff) {
      minDiff = diff;
      closest = t;
    }
  }
  return minDiff <= 600_000 ? closest : null;
}

function buildChartData(
  current: ClimateDataPoint[],
  previous: ClimateDataPoint[] | null,
  entityId: string,
  range: Range,
): ChartDataPoint[] {
  const currentFiltered = current.filter((p) => p.entityId === entityId);

  const timeMap = new Map<number, ChartDataPoint>();

  for (const point of currentFiltered) {
    const t = new Date(point.time).getTime();
    timeMap.set(t, { time: t, value: point.value, prevValue: null });
  }

  if (previous) {
    const prevFiltered = previous.filter((p) => p.entityId === entityId);
    const rangeMs = RANGE_MS[range];

    for (const point of prevFiltered) {
      const originalTime = new Date(point.time).getTime();
      const shiftedTime = originalTime + rangeMs;

      const match = findClosestTime(timeMap, shiftedTime);
      if (match !== null) {
        timeMap.get(match)!.prevValue = point.value;
      } else {
        timeMap.set(shiftedTime, {
          time: shiftedTime,
          value: null,
          prevValue: point.value,
        });
      }
    }
  }

  return Array.from(timeMap.values()).sort((a, b) => a.time - b.time);
}

function formatTime(timestamp: number, range: Range): string {
  const date = new Date(timestamp);
  if (range === "1h" || range === "24h") {
    return date.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTooltipTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getLatestReading(
  data: ClimateDataPoint[],
  entityId: string,
): number | null {
  const filtered = data.filter((p) => p.entityId === entityId);
  if (filtered.length === 0) return null;
  const latest = filtered.reduce((a, b) =>
    new Date(a.time) > new Date(b.time) ? a : b,
  );
  return Math.round(latest.value * 10) / 10;
}

const RANGE_MS: Record<Range, number> = {
  "1h": 86400_000,
  "24h": 86400_000,
  "7d": 604800_000,
  "30d": 2592000_000,
};

// Actual width of each range's x-axis (distinct from RANGE_MS, whose "1h"
// value is the 24h compare offset). Used to give every chart an identical
// x-axis domain so series with less history read as visibly shorter.
const RANGE_SPAN_MS: Record<Range, number> = {
  "1h": 3600_000,
  "24h": 86400_000,
  "7d": 604800_000,
  "30d": 2592000_000,
};

function ChartTooltip({
  active,
  payload,
  label,
  unit,
  range,
  compare,
  color,
}: {
  active?: boolean;
  payload?: Array<{ dataKey: string; value: number | null }>;
  label?: number;
  unit: string;
  range: Range;
  compare: boolean;
  color: string;
}) {
  if (!active || !payload?.length || label == null) return null;

  const currentValue = payload.find((p) => p.dataKey === "value")?.value;
  const prevValue = payload.find((p) => p.dataKey === "prevValue")?.value;
  const hasPrev = compare && prevValue != null;

  return (
    <div
      style={{
        backgroundColor: "#fafaf9",
        border: "1px solid #e7e5e4",
        borderRadius: "8px",
        fontSize: "13px",
        padding: "8px 12px",
      }}
    >
      <div>
        {hasPrev && (
          <div style={{ fontSize: "11px", color: "#78716c", marginBottom: "2px" }}>
            Current
          </div>
        )}
        <div style={{ color: "#44403c", fontWeight: 500, marginBottom: hasPrev ? "8px" : 0 }}>
          <span style={{ color: "#78716c", fontWeight: 400 }}>
            {formatTooltipTime(label)}
          </span>
          {currentValue != null && (
            <>
              {" "}
              <span style={{ color, fontWeight: 600 }}>
                {Math.round(currentValue * 10) / 10}{unit}
              </span>
            </>
          )}
        </div>
      </div>
      {hasPrev && (
        <div>
          <div style={{ fontSize: "11px", color: "#78716c", marginBottom: "2px" }}>
            Previous
          </div>
          <div>
            <span style={{ color: "#78716c" }}>
              {formatTooltipTime(label - RANGE_MS[range])}
            </span>
            {" "}
            <span style={{ color, fontWeight: 600, opacity: 0.6 }}>
              {Math.round(prevValue! * 10) / 10}{unit}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

interface RoomChartProps {
  data: ChartDataPoint[];
  label: string;
  unit: string;
  color: string;
  range: Range;
  compare: boolean;
  domain: [number, number];
}

function RoomChart({ data, label, unit, color, range, compare, domain }: RoomChartProps) {
  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
        No data available
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-gray-500 mb-2">{label}</p>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 10, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis
            dataKey="time"
            type="number"
            scale="time"
            domain={domain}
            tickFormatter={(t) => formatTime(t, range)}
            stroke="#9ca3af"
            fontSize={11}
            minTickGap={40}
          />
          <YAxis
            stroke="#9ca3af"
            fontSize={11}
            tickFormatter={(v) => `${v}${unit}`}
            width={50}
          />
          <Tooltip
            content={
              <ChartTooltip unit={unit} range={range} compare={compare} color={color} />
            }
          />
          <Line
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={{ r: 2, fill: color, strokeWidth: 0 }}
            activeDot={{ r: 4, strokeWidth: 0 }}
            name="Current"
            connectNulls
            isAnimationActive={false}
          />
          {compare && (
            <Line
              dataKey="prevValue"
              stroke={color}
              strokeWidth={1.5}
              strokeDasharray="5 5"
              strokeOpacity={0.5}
              dot={{ r: 2.5, fill: color, strokeWidth: 0, fillOpacity: 0.5 }}
              activeDot={{ r: 4, strokeWidth: 0 }}
              name="Previous"
              connectNulls
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

interface StatCardProps {
  label: string;
  temperature: number | null;
  humidity: number | null;
  co2: number | null;
  color: string;
}

function StatCard({ label, temperature, humidity, co2, color }: StatCardProps) {
  return (
    <div className="bg-stone-100 border border-stone-200 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: color }}
        />
        <span className="text-sm font-medium text-gray-700">{label}</span>
      </div>
      <div className="flex gap-4">
        <div>
          <span className="text-2xl font-bold text-gray-900">
            {temperature !== null ? `${temperature}°` : "—"}
          </span>
          <span className="text-xs text-gray-400 ml-1">C</span>
        </div>
        <div>
          <span className="text-2xl font-bold text-gray-900">
            {humidity !== null ? `${humidity}%` : "—"}
          </span>
          <span className="text-xs text-gray-400 ml-1">RH</span>
        </div>
        {co2 !== null && (
          <div>
            <span className="text-2xl font-bold text-gray-900">
              {Math.round(co2)}
            </span>
            <span className="text-xs text-gray-400 ml-1">ppm</span>
          </div>
        )}
      </div>
    </div>
  );
}

function uvColor(index: number): string {
  if (index < 3) return "#22c55e";
  if (index < 5) return "#eab308";
  if (index < 7) return "#f97316";
  return "#ef4444";
}

function ForecastCard({ forecast }: { forecast: ForecastData | null }) {
  const condition = forecast?.condition ?? null;
  const config = condition ? CONDITION_CONFIG[condition] : null;
  const conditionLabel = config?.label ?? condition;

  const temp =
    forecast?.temperature !== null && forecast?.temperature !== undefined
      ? Math.round(forecast.temperature * 10) / 10
      : null;
  const humidity =
    forecast?.humidity !== null && forecast?.humidity !== undefined
      ? Math.round(forecast.humidity)
      : null;
  const wind =
    forecast?.windSpeed !== null && forecast?.windSpeed !== undefined
      ? Math.round(forecast.windSpeed * 10) / 10
      : null;
  const uv =
    forecast?.uvIndex !== null && forecast?.uvIndex !== undefined
      ? Math.round(forecast.uvIndex * 10) / 10
      : null;

  return (
    <div className="bg-stone-100 border border-stone-200 rounded-xl p-4 flex items-center gap-4">
      <div className="w-14 h-14 shrink-0 rounded-full bg-white flex items-center justify-center shadow-sm">
        <Icon
          icon={config?.icon ?? "meteocons:cloudy-fill"}
          className="w-10 h-10"
          style={{ filter: "saturate(1.6)" }}
        />
      </div>
      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6 min-w-0">
        <div>
          <span className="text-xs text-gray-400">Outside</span>
          <p className="text-lg font-bold text-gray-900">
            {conditionLabel ?? "—"}
          </p>
        </div>
        <div className="flex items-baseline gap-3 sm:gap-6 min-w-0">
          <div>
            <span className="text-xs text-gray-400">Temp</span>
            <p className="text-base sm:text-lg font-bold text-gray-900">
              {temp !== null ? `${temp}°C` : "—"}
            </p>
          </div>
          <div>
            <span className="text-xs text-gray-400">Humidity</span>
            <p className="text-base sm:text-lg font-bold text-gray-900">
              {humidity !== null ? `${humidity}%` : "—"}
            </p>
          </div>
          <div>
            <span className="text-xs text-gray-400">Wind</span>
            <p className="text-base sm:text-lg font-bold text-gray-900 whitespace-nowrap">
              {wind !== null ? (
                <>
                  {wind} <span className="text-xs sm:text-sm font-medium text-gray-500">km/h</span>
                </>
              ) : "—"}
            </p>
          </div>
          <div>
            <span className="text-xs text-gray-400">UV</span>
            <p className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-1.5">
              {uv !== null ? (
                <>
                  {uv}
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: uvColor(uv) }} />
                </>
              ) : "—"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const ALL_ROOMS = FLOORS.flatMap((f) => f.rooms);

export default function ClimateCharts() {
  const [range, setRange] = useState<Range>("24h");
  const [compare, setCompare] = useState(false);
  const [currentData, setCurrentData] = useState<ClimateDataPoint[]>([]);
  const [previousData, setPreviousData] = useState<ClimateDataPoint[] | null>(null);
  const [latestData, setLatestData] = useState<ClimateDataPoint[]>([]);
  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [initialLoad, setInitialLoad] = useState(true);
  const [fetchingCurrent, setFetchingCurrent] = useState(false);
  const [fetchingPrevious, setFetchingPrevious] = useState(false);
  const [error, setError] = useState(false);

  const fetching = fetchingCurrent || fetchingPrevious;

  useEffect(() => {
    fetch("/api/forecast")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => setForecast(json ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setFetchingCurrent(true);
    setError(false);

    fetch(`/api/climate?range=${range}`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((json) => {
        setCurrentData(json.current);
        if (latestData.length === 0) {
          setLatestData(json.current);
        }
        setInitialLoad(false);
        setFetchingCurrent(false);
      })
      .catch(() => {
        setError(true);
        setInitialLoad(false);
        setFetchingCurrent(false);
      });
  }, [range]);

  useEffect(() => {
    if (!compare) {
      setPreviousData(null);
      return;
    }

    setFetchingPrevious(true);

    fetch(`/api/climate?range=${range}&compare=true`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((json) => {
        setPreviousData(json.previous);
        setFetchingPrevious(false);
      })
      .catch(() => {
        setPreviousData(null);
        setFetchingPrevious(false);
      });
  }, [range, compare]);

  const data = { current: currentData, previous: previousData };

  const previousDataEmpty =
    compare && !fetchingPrevious && (!previousData || previousData.length === 0);

  const statCards = useMemo(
    () =>
      ALL_ROOMS.map((room) => ({
        room,
        temperature: getLatestReading(latestData, room.tempEntityId),
        humidity: getLatestReading(latestData, room.humidityEntityId),
        co2: room.co2EntityId
          ? getLatestReading(latestData, room.co2EntityId)
          : null,
      })),
    [latestData],
  );

  return (
    <div>
      <div className="mb-4">
        <ForecastCard forecast={forecast} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {statCards.map(({ room, temperature, humidity, co2 }) => (
          <StatCard
            key={room.id}
            label={room.label}
            temperature={temperature}
            humidity={humidity}
            co2={co2}
            color={room.color}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-8">
        <div className="flex bg-stone-100 border border-stone-200 rounded-lg p-1">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              disabled={fetching}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                range === r
                  ? "bg-emerald-600 text-white"
                  : "text-gray-600 hover:text-gray-900"
              } ${fetching ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            >
              {RANGE_LABELS[r]}
            </button>
          ))}
        </div>

        <label className={`flex items-center gap-2 text-sm text-gray-600 select-none ${fetching ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
          <input
            type="checkbox"
            checked={compare}
            onChange={(e) => setCompare(e.target.checked)}
            disabled={fetching}
            className="accent-emerald-600"
          />
          Compare to previous period
        </label>
      </div>

      {previousDataEmpty && (
        <div className="mb-6 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
          No historical data available for the previous period. Comparison data will appear as more data is collected.
        </div>
      )}

      {initialLoad ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="text-center py-20 text-gray-500">
          Failed to load climate data. Please try again later.
        </div>
      ) : (
        <div className="relative">
          {fetching && (
            <div className="absolute top-0 right-0 z-10">
              <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          <div className={fetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <ChartContent
              data={data}
              range={range}
              compare={compare}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function ChartContent({
  data,
  range,
  compare,
}: {
  data: { current: ClimateDataPoint[]; previous: ClimateDataPoint[] | null };
  range: Range;
  compare: boolean;
}) {
  // A single x-axis domain shared by every chart, so a series with less
  // history (e.g. a newly added CO2 sensor) visibly occupies only part of
  // the axis instead of stretching its sparse data across the full width.
  const domain = useMemo<[number, number]>(() => {
    let end = -Infinity;
    for (const p of data.current) end = Math.max(end, new Date(p.time).getTime());
    if (compare && data.previous) {
      for (const p of data.previous) {
        end = Math.max(end, new Date(p.time).getTime() + RANGE_MS[range]);
      }
    }
    if (end === -Infinity) end = Date.now();
    return [end - RANGE_SPAN_MS[range], end];
  }, [data, range, compare]);

  return (
    <>
      {FLOORS.map((floor) => (
        <div key={floor.label} className="mb-10">
          <h3 className="font-display text-lg font-bold text-gray-700 mb-4">
            {floor.label}
          </h3>
          <div className="space-y-8">
            {floor.rooms.map((room) => (
              <RoomCharts
                key={room.id}
                room={room}
                data={data}
                range={range}
                compare={compare}
                domain={domain}
              />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function RoomCharts({
  room,
  data,
  range,
  compare,
  domain,
}: {
  room: RoomConfig;
  data: { current: ClimateDataPoint[]; previous: ClimateDataPoint[] | null };
  range: Range;
  compare: boolean;
  domain: [number, number];
}) {
  const tempData = useMemo(
    () =>
      buildChartData(
        data.current,
        compare ? data.previous : null,
        room.tempEntityId,
        range,
      ),
    [data, room.tempEntityId, range, compare],
  );

  const humidityData = useMemo(
    () =>
      buildChartData(
        data.current,
        compare ? data.previous : null,
        room.humidityEntityId,
        range,
      ),
    [data, room.humidityEntityId, range, compare],
  );

  const co2Data = useMemo(
    () =>
      room.co2EntityId
        ? buildChartData(
            data.current,
            compare ? data.previous : null,
            room.co2EntityId,
            range,
          )
        : null,
    [data, room.co2EntityId, range, compare],
  );

  return (
    <div className="bg-white border border-stone-200 rounded-xl p-5">
      <h4 className="font-display font-bold text-gray-800 mb-4 flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full inline-block"
          style={{ backgroundColor: room.color }}
        />
        {room.label}
      </h4>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RoomChart
          data={tempData}
          label="Temperature"
          unit="°C"
          color={room.color}
          range={range}
          compare={compare}
          domain={domain}
        />
        <RoomChart
          data={humidityData}
          label="Relative Humidity"
          unit="%"
          color={room.color}
          range={range}
          compare={compare}
          domain={domain}
        />
        {co2Data && (
          <RoomChart
            data={co2Data}
            label="CO₂"
            unit=" ppm"
            color={room.color}
            range={range}
            compare={compare}
            domain={domain}
          />
        )}
      </div>
    </div>
  );
}
