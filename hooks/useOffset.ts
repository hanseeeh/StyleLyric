'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { loadOffset, saveOffset } from '@/lib/timing';

export function useOffset(trackId: string | null) {
  const [offset, setOffset] = useState(0);
  const offsetRef = useRef(0);

  useEffect(() => {
    const ms = trackId ? loadOffset(trackId) : 0;
    offsetRef.current = ms;
    setOffset(ms);
  }, [trackId]);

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
