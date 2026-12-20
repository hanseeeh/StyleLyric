"use client";

import { useEffect, useState } from "react";

const TICK_MS = 200;

/** Sisa detik (dibulatkan ke atas) sampai `targetMs` di waktu lagu. null kalau target tidak ada. */
export function useCountdown(targetMs: number | null, getPos: () => number | null): number | null {
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const pos = getPos();
      setSeconds(targetMs == null || pos == null ? null : Math.max(0, Math.ceil((targetMs - pos) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(id);
  }, [targetMs, getPos]);

  return seconds;
}
