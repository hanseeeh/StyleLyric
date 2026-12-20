import { NextResponse, type NextRequest } from "next/server";
import { hasAccess } from "@/lib/access";

const UA = "stylelyric/0.1";

type LrcRecord = {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
};

/** "Song - Remastered 2011" / "Song (feat. X)" -> "Song" */
const cleanTitle = (t: string) =>
  t
    .replace(/\s*[([](feat|ft|with)\.?\s[^)\]]*[)\]]/gi, "")
    .replace(/\s+-\s+.*$/, "")
    .trim();

async function lrclib<T>(path: string, params: Record<string, string>): Promise<T | null> {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
  const res = await fetch(`https://lrclib.net/api/${path}?${qs}`, {
    headers: { "User-Agent": UA },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`lrclib ${path} ${res.status}`);
  return (await res.json()) as T;
}

const hasContent = (r: LrcRecord | null): r is LrcRecord =>
  !!r && Boolean(r.syncedLyrics || r.plainLyrics || r.instrumental);

function pickBest(list: LrcRecord[], duration: number): LrcRecord | null {
  const usable = list.filter(hasContent);
  if (!duration) return usable.find((r) => r.syncedLyrics) ?? usable[0] ?? null;
  const near = usable.filter((r) => Math.abs(r.duration - duration) <= 3);
  const pool = near.length ? near : usable.filter((r) => Math.abs(r.duration - duration) <= 10);
  pool.sort(
    (a, b) =>
      Number(!!b.syncedLyrics) - Number(!!a.syncedLyrics) ||
      Math.abs(a.duration - duration) - Math.abs(b.duration - duration),
  );
  return pool[0] ?? null;
}

const found = (r: LrcRecord) =>
  NextResponse.json(
    {
      found: true,
      instrumental: r.instrumental,
      syncedLyrics: r.syncedLyrics,
      plainLyrics: r.plainLyrics,
    },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
  );

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const track = sp.get("track")?.trim() ?? "";
  const artist = sp.get("artist")?.trim() ?? "";
  const album = sp.get("album")?.trim() ?? "";
  const duration = Number(sp.get("duration")) || 0;

  // Lapis kedua selain proxy.ts, supaya proxy lirik ini tidak bisa dipakai orang lain
  if (!(await hasAccess(req))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!track || !artist) {
    return NextResponse.json({ error: "track dan artist wajib" }, { status: 400 });
  }

  const titles = [...new Set([track, cleanTitle(track)])].filter(Boolean);

  try {
    for (const t of titles) {
      const r = await lrclib<LrcRecord>("get", {
        track_name: t,
        artist_name: artist,
        album_name: album,
        duration: duration ? String(duration) : "",
      });
      if (hasContent(r)) return found(r);
    }

    for (const t of titles) {
      const list = (await lrclib<LrcRecord[]>("search", { track_name: t, artist_name: artist })) ?? [];
      const pick = pickBest(list, duration);
      if (pick) return found(pick);
    }

    return NextResponse.json(
      { found: false },
      { headers: { "Cache-Control": "public, s-maxage=3600" } },
    );
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
