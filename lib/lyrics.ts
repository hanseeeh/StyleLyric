import { idbGet, idbSet } from "./idb";
import type { Track } from "./spotify";

export type LyricLine = { time: number; text: string };

export type Lyrics =
  | { kind: "synced"; lines: LyricLine[] }
  | { kind: "plain"; lines: string[] }
  | { kind: "instrumental" }
  | { kind: "none" }
  | { kind: "error" };

type ApiResponse = {
  found: boolean;
  instrumental?: boolean;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
};

type CacheEntry = { v: number; at: number; data: Lyrics };

const CACHE_VERSION = 1;
const MISS_TTL_MS = 24 * 60 * 60 * 1000;
const TIME_TAG = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/y;
const WORD_TAG = /<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g;

export function parseLRC(lrc: string): LyricLine[] {
  const out: LyricLine[] = [];
  let offset = 0;

  for (const raw of lrc.split(/\r?\n/)) {
    const line = raw.trim();
    const off = /^\[offset:\s*([+-]?\d+)\s*\]$/i.exec(line);
    if (off) {
      offset = Number(off[1]);
      continue;
    }

    const times: number[] = [];
    let pos = 0;
    for (;;) {
      TIME_TAG.lastIndex = pos;
      const m = TIME_TAG.exec(line);
      if (!m) break;
      times.push(Number(m[1]) * 60_000 + Number(m[2].replace(":", ".")) * 1000);
      pos = TIME_TAG.lastIndex;
    }
    if (!times.length) continue;

    const text = line.slice(pos).replace(WORD_TAG, "").replace(/\s+/g, " ").trim();
    for (const t of times) out.push({ time: Math.max(0, Math.round(t - offset)), text });
  }

  return out.sort((a, b) => a.time - b.time);
}

function toLyrics(j: ApiResponse): Lyrics {
  if (!j.found) return { kind: "none" };
  if (j.syncedLyrics) {
    const lines = parseLRC(j.syncedLyrics);
    if (lines.some((l) => l.text)) return { kind: "synced", lines };
  }
  if (j.plainLyrics) {
    const lines = j.plainLyrics
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length) return { kind: "plain", lines };
  }
  if (j.instrumental) return { kind: "instrumental" };
  return { kind: "none" };
}

export async function fetchLyrics(track: Track, signal?: AbortSignal): Promise<Lyrics> {
  const key = `lyrics:${track.id}`;
  const cached = await idbGet<CacheEntry>(key).catch(() => undefined);
  if (cached && cached.v === CACHE_VERSION) {
    const isMiss = cached.data.kind === "none";
    if (!isMiss || Date.now() - cached.at < MISS_TTL_MS) return cached.data;
  }

  const params = new URLSearchParams({
    track: track.name,
    artist: track.artists[0] ?? "",
    album: track.album,
    duration: String(Math.round(track.durationMs / 1000)),
  });
  const res = await fetch(`/api/lyrics?${params}`, { signal });
  if (!res.ok) throw new Error(`lyrics ${res.status}`);

  const data = toLyrics((await res.json()) as ApiResponse);
  await idbSet(key, { v: CACHE_VERSION, at: Date.now(), data } satisfies CacheEntry).catch(() => {});
  return data;
}
