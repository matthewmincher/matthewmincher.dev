export interface ReadingDay {
  date: string; // YYYY-MM-DD
  minutes: number;
}

export interface ReadingSummary {
  streak: number;
  days: ReadingDay[]; // consecutive days, oldest first
}

export interface StoredReading extends ReadingSummary {
  updatedAt: string;
}

// Written by the upload endpoint in worker.ts and read when the site builds.
export const READING_FILE = "reading.json";
const READING_URL = `https://assets.matthewmincher.dev/${READING_FILE}`;

// Uploads can carry up to a month, but only the last week is kept, because the
// file is public.
const SHOWN_DAYS = 7;
const MAX_DAYS = 31;
const DAY_MS = 24 * 60 * 60 * 1000;
// The data comes from a Mac that may be off, so hide it once it is too old.
const STALE_MS = 3 * DAY_MS;

// Returns a clean copy, or null if anything about the value looks wrong. Only
// known fields are kept, so nothing else can end up on a public endpoint.
export function parseReadingSummary(value: unknown): ReadingSummary | null {
  const { streak, days } = (value ?? {}) as Partial<ReadingSummary>;

  if (!Number.isInteger(streak) || streak! < 0 || streak! > 100_000) {
    return null;
  }
  if (!Array.isArray(days)) return null;
  if (days.length < SHOWN_DAYS || days.length > MAX_DAYS) return null;

  const clean: ReadingDay[] = [];
  let previous: number | null = null;
  for (const day of days) {
    const date = day?.date;
    const minutes = day?.minutes;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return null;
    }
    const time = Date.parse(`${date}T00:00:00Z`);
    if (Number.isNaN(time)) return null;
    if (new Date(time).toISOString().slice(0, 10) !== date) return null;
    if (previous !== null && time - previous !== DAY_MS) return null;
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
      return null;
    }
    previous = time;
    clean.push({ date, minutes });
  }

  return { streak: streak!, days: clean };
}

export function toStoredReading(
  summary: ReadingSummary,
  updatedAt: string,
): StoredReading {
  return {
    streak: summary.streak,
    days: summary.days.slice(-SHOWN_DAYS),
    updatedAt,
  };
}

// Sample values so the section is visible in `npm run dev`.
function sampleReading(): StoredReading {
  const minutes = [111, 114, 181, 162, 158, 167, 82];
  const now = Date.now();
  return {
    streak: 2550,
    days: minutes.map((value, i) => ({
      date: new Date(now - (6 - i) * DAY_MS).toISOString().slice(0, 10),
      minutes: value,
    })),
    updatedAt: new Date(now).toISOString(),
  };
}

export async function getReading(): Promise<StoredReading | null> {
  if (import.meta.env.DEV) return sampleReading();

  try {
    const response = await fetch(READING_URL);
    if (!response.ok) return null;
    const data = await response.json();
    const summary = parseReadingSummary(data);
    const age = Date.now() - Date.parse(data?.updatedAt);
    if (!summary || !(age < STALE_MS)) return null;
    return toStoredReading(summary, data.updatedAt);
  } catch {
    return null;
  }
}
