"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadOffset, saveOffset } from "@/lib/timing";

/** Offset sinkron per lagu. offsetRef dibaca di loop animasi tanpa memicu render. */
export function useOffset(trackId: string | null) {
  const [offset, setOffset] = useState(0);
  const offsetRef = useRef(0);

  useEffect(() => {
    const ms = trackId ? loadOffset(trackId) : 0;
    offsetRef.current = ms;
    setOffset(ms);
  }, [trackId]);

  /** Geser offset, mengembalikan nilai baru (null kalau tidak ada lagu). */
  const nudge = useCallback(
    (deltaMs: number): number | null => {
      if (!trackId) return null;
      const next = offsetRef.current + deltaMs;
      offsetRef.current = next;
      setOffset(next);
      saveOffset(trackId, next);
      return next;
    },
    [trackId],
  );

  return { offset, offsetRef, nudge };
}
