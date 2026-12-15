import { useEffect, useState } from "react";
import type { LastfmTrack } from "../data/lastfm";

interface Props {
  initialTracks: LastfmTrack[];
  count: number;
}

const POLL_MS = 3 * 60 * 1000;

function timeAgo(timestamp: number): string {
  const seconds = Math.floor(Date.now() / 1000 - timestamp);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function when(track: LastfmTrack) {
  if (track.nowPlaying) return "Now";
  return track.timestamp ? timeAgo(track.timestamp) : null;
}

export default function RecentListens({ initialTracks, count }: Props) {
  const [tracks, setTracks] = useState(initialTracks);
  const [, setTick] = useState(0);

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

    const events = ["scroll", "mousemove", "click", "keydown", "touchstart"];
    const onInteraction = () => {
      events.forEach((e) => window.removeEventListener(e, onInteraction));
      poll();
      interval = setInterval(poll, POLL_MS);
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
    const timer = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {tracks.slice(0, count).map((track, i) => {
        const time = when(track);
        return (
          <li key={`${track.name}-${track.artist}-${i}`} className="flex items-center gap-3.5">
            <span aria-hidden="true" className="size-12 flex-none overflow-hidden rounded-[3px] bg-placeholder">
              {track.imageUrl && (
                <img src={track.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              {track.name}
              <br />
              <span className="text-ink-muted">
                {track.artist}
                {time && `, ${time}`}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
