"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { reconcile, type Clock } from "@/lib/clock";
import { isLoggedIn, logout, startPolling, type Track } from "@/lib/spotify";

const describeError = (status: number) =>
  status === 403
    ? "403: akun ini belum ditambahkan di User Management app Spotify"
    : "Gagal menghubungi Spotify, mencoba lagi…";

/** Status login + lagu yang sedang diputar. Posisi lagu ada di clockRef supaya tidak memicu render. */
export function usePlayback() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const clockRef = useRef<Clock | null>(null);
  const trackIdRef = useRef<string | null>(null);

  useEffect(() => {
    const loggedIn = isLoggedIn();
    setAuthed(loggedIn);
    if (!loggedIn) return;

    return startPolling((result) => {
      switch (result.kind) {
        case "unauthorized":
          setAuthed(false);
          return;

        case "error":
          setError(describeError(result.status));
          return;

        case "idle":
          clockRef.current = null;
          trackIdRef.current = null;
          setError(null);
          setTrack(null);
          setIsPlaying(false);
          return;

        case "playing": {
          const { snap } = result;
          const isNewTrack = snap.track.id !== trackIdRef.current;
          clockRef.current = reconcile(isNewTrack ? null : clockRef.current, snap);
          if (isNewTrack) {
            trackIdRef.current = snap.track.id;
            setTrack(snap.track);
          }
          setError(null);
          setIsPlaying(snap.isPlaying);
        }
      }
    });
  }, []);

  const signOut = useCallback(() => {
    logout();
    setAuthed(false);
  }, []);

  return { authed, error, track, isPlaying, clockRef, signOut };
}
