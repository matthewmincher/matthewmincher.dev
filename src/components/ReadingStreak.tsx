import { useEffect, useId, useRef, useState } from "react";
import { parseStoredReading, type StoredReading } from "../data/reading";

interface Props {
  initialReading: StoredReading | null;
}

const POLL_MS = 15 * 60 * 1000;
const STALE_MS = 3 * 24 * 60 * 60 * 1000;

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function weekday(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    timeZone: "UTC",
  });
}

export default function ReadingStreak({ initialReading }: Props) {
  const [reading, setReading] = useState(initialReading);
  // Null until mount: the page is prerendered, so its clock is out of date.
  const [now, setNow] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const tooltipId = useId();

  useEffect(() => {
    const refresh = async () => {
      setNow(Date.now());
      try {
        const res = await fetch("/api/reading");
        if (!res.ok) return;
        const latest = parseStoredReading(await res.json());
        if (latest) setReading(latest);
      } catch {}
    };
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!button.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!reading) return null;
  // The data comes from a Mac that may be off, so hide it once it's too old.
  if (now !== null && now - Date.parse(reading.updatedAt) > STALE_MS) {
    return null;
  }

  const longest = Math.max(...reading.days.map((day) => day.minutes), 1);

  const streak = reading.streak.toLocaleString("en-GB");

  return (
    <div className="relative mt-5 w-fit text-xs text-stone-500">
      <button
        ref={button}
        type="button"
        aria-label={`${streak} day reading streak`}
        aria-describedby={tooltipId}
        className="flex items-center gap-1.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-500"
        onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
        onFocus={(e) =>
          e.currentTarget.matches(":focus-visible") && setOpen(true)
        }
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          const { pointerType } = e.nativeEvent as PointerEvent;
          setOpen((current) => pointerType === "mouse" || !current);
        }}
      >
        <svg
          className="h-3 w-3 text-stone-400"
          viewBox="0 0 448 512"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M159.3 5.4c7.8-7.3 19.9-7.2 27.7.1c27.6 25.9 53.5 53.8 77.7 84c11-14.4 23.5-30.1 37-42.9c7.9-7.4 20.1-7.4 28 .1c34.6 33 63.9 76.6 84.5 118c20.3 40.8 33.8 82.5 33.8 111.9C448 404.2 348.2 512 224 512C98.4 512 0 404.1 0 276.5c0-38.4 17.8-85.3 45.4-131.7C73.3 97.7 112.7 48.6 159.3 5.4M225.7 416c25.3 0 47.7-7 68.8-21c42.1-29.4 53.4-88.2 28.1-134.4c-4.5-9-16-9.6-22.5-2l-25.2 29.3c-6.6 7.6-18.5 7.4-24.7-.5c-16.5-21-46-58.5-62.8-79.8c-6.3-8-18.3-8.1-24.7-.1c-33.8 42.5-50.8 69.3-50.8 99.4c.1 68.5 50.7 109.1 113.8 109.1" />
        </svg>
        <span>{streak}</span>
        <span aria-hidden="true" className="ml-1 flex h-3 items-end gap-0.5">
          {reading.days.map((day) => (
            <span
              key={day.date}
              className="min-h-px w-1 bg-stone-300"
              style={{ height: `${(day.minutes / longest) * 100}%` }}
            />
          ))}
        </span>
      </button>
      <div
        id={tooltipId}
        role="tooltip"
        hidden={!open}
        className="absolute bottom-full left-0 z-10 mb-2 w-44 rounded-lg bg-stone-800 px-3 py-2 text-stone-100 shadow-lg"
      >
        <p className="font-medium">{streak} day reading streak</p>
        <ul className="mt-1.5 space-y-0.5 text-stone-300">
          {reading.days.map((day) => (
            <li key={day.date} className="flex justify-between">
              <span>{weekday(day.date)}</span>{" "}
              <span>{formatMinutes(day.minutes)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
