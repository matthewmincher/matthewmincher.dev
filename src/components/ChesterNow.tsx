import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { CONDITION_CONFIG } from "./climate/conditions";

interface Forecast {
  temperature: number | null;
  condition: string | null;
}

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
});

export default function ChesterNow() {
  // Null until mount: the page is prerendered, so a server-side time would be stale.
  const [now, setNow] = useState<Date | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    fetch("/api/forecast")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => setForecast(json))
      .catch(() => {});
  }, []);

  const condition = forecast?.condition
    ? CONDITION_CONFIG[forecast.condition]
    : null;
  const temperature =
    forecast?.temperature != null ? Math.round(forecast.temperature) : null;

  return (
    <div>
      <p className="font-display text-lg font-bold text-white">Chester, UK</p>
      <p className="mt-1 flex h-6 items-center gap-4 text-sm text-stone-300 tabular-nums">
        {now && <time>{timeFormat.format(now)}</time>}
        {temperature !== null && (
          <span className="flex items-center gap-1.5">
            {condition && (
              // Fixed-size slot: the icon's SVG loads after the text, and
              // would otherwise push the temperature across when it arrives.
              <span className="size-6 shrink-0">
                <Icon icon={condition.icon} className="size-6" aria-hidden />
              </span>
            )}
            {temperature}°C
            {condition && (
              <span className="text-stone-400">{condition.label}</span>
            )}
          </span>
        )}
      </p>
    </div>
  );
}
