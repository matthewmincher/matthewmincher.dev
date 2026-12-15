import { useState, useEffect } from "react";
import type { LastfmTrack } from "../data/lastfm";

interface Props {
  initialTracks: LastfmTrack[];
}

function timeAgo(timestamp: number, now: number): string {
  const seconds = Math.floor(now / 1000 - timestamp);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function EqBars() {
  return (
    <div className="flex h-3 items-end gap-0.5">
      <span className="w-0.5 animate-eq-1 rounded-full bg-emerald-400" />
      <span className="w-0.5 animate-eq-2 rounded-full bg-emerald-400" />
      <span className="w-0.5 animate-eq-3 rounded-full bg-emerald-400" />
    </div>
  );
}

// `now` is null until mount: the page is prerendered, so a relative time
// computed on the server would never match the client's clock.
function TrackRow({ track, now }: { track: LastfmTrack; now: number | null }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-stone-100">
        {track.imageUrl ? (
          <img
            src={track.imageUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-stone-100 to-stone-200">
            <svg
              className="h-4 w-4 text-stone-300"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55C7.79 13 6 14.79 6 17s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
            </svg>
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-700">
          {track.name}
        </p>
        <p className="truncate text-xs text-stone-400">{track.artist}</p>
      </div>
      <span className="shrink-0 text-xs whitespace-nowrap text-stone-400">
        {track.nowPlaying ? (
          <span className="flex items-center gap-1.5 font-medium text-emerald-500">
            <EqBars />
            Now
          </span>
        ) : track.timestamp && now !== null ? (
          timeAgo(track.timestamp, now)
        ) : (
          ""
        )}
      </span>
    </li>
  );
}

export default function RecentListens({ initialTracks }: Props) {
  const [tracks, setTracks] = useState(initialTracks);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;

    const poll = async () => {
      try {
        const res = await fetch("/api/lastfm");
        if (res.ok) {
          const data = await res.json();
          if (data.tracks?.length) setTracks(data.tracks);
        }
      } catch {}
    };

    const startPolling = () => {
      poll();
      interval = setInterval(poll, 3 * 60 * 1000);
    };

    const events = ["scroll", "mousemove", "click", "keydown", "touchstart"];
    const onInteraction = () => {
      events.forEach((e) => window.removeEventListener(e, onInteraction));
      startPolling();
    };
    events.forEach((e) =>
      window.addEventListener(e, onInteraction, { once: true, passive: true }),
    );

    return () => {
      events.forEach((e) => window.removeEventListener(e, onInteraction));
      if (interval) clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  if (tracks.length === 0) return null;

  const leftCol = tracks.slice(0, 5);
  const rightCol = tracks.slice(5);

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 md:gap-x-12">
        <ul className="space-y-1">
          {leftCol.map((track, i) => (
            <TrackRow
              key={`${track.name}-${track.artist}-${i}`}
              track={track}
              now={now}
            />
          ))}
        </ul>
        {rightCol.length > 0 && (
          <ul className="hidden space-y-1 md:block">
            {rightCol.map((track, i) => (
              <TrackRow
                key={`${track.name}-${track.artist}-${i}`}
                track={track}
                now={now}
              />
            ))}
          </ul>
        )}
      </div>
      <a
        href="https://www.last.fm/user/matthewmincher"
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex items-center gap-1 text-sm text-emerald-600 transition-colors hover:text-emerald-500"
      >
        See more on Last.fm
        <svg
          className="h-3 w-3"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 3l5 5-5 5" />
        </svg>
      </a>
    </div>
  );
}
