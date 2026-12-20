"use client";

import { useEffect, useState } from "react";
import { dominantColor, type RGB } from "@/lib/color";
import { fetchLyrics, type Lyrics } from "@/lib/lyrics";
import type { Track } from "@/lib/spotify";

type Loader<T> = (track: Track, signal: AbortSignal) => Promise<T>;

/** Muat data per lagu. Mengembalikan null selama masih memuat lagu yang sekarang. */
function useTrackResource<T>(track: Track | null, load: Loader<T>, onError: T): T | null {
  const [state, setState] = useState<{ trackId: string; value: T } | null>(null);

  useEffect(() => {
    if (!track) return;
    const ctrl = new AbortController();
    const settle = (value: T) => {
      if (!ctrl.signal.aborted) setState({ trackId: track.id, value });
    };
    load(track, ctrl.signal).then(settle, () => settle(onError));
    return () => ctrl.abort();
  }, [track, load, onError]);

  return track && state?.trackId === track.id ? state.value : null;
}

const LYRICS_ERROR: Lyrics = { kind: "error" };
const loadAlbumColor: Loader<RGB | null> = (track) =>
  track.albumArt ? dominantColor(track.albumArt) : Promise.resolve(null);

export const useLyrics = (track: Track | null) => useTrackResource(track, fetchLyrics, LYRICS_ERROR);

export const useAlbumColor = (track: Track | null) => useTrackResource(track, loadAlbumColor, null);
