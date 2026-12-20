"use client";

import { useEffect, useState } from "react";

const ACTIVITY_EVENTS = ["pointermove", "pointerdown", "keydown"] as const;

/** true selama user masih bergerak/menekan tombol dalam `timeoutMs` terakhir. */
export function useUserActive(timeoutMs: number): boolean {
  const [active, setActive] = useState(true);

  useEffect(() => {
    let timer: number | undefined;
    const wake = () => {
      setActive(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setActive(false), timeoutMs);
    };

    wake();
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, wake));
    return () => {
      window.clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, wake));
    };
  }, [timeoutMs]);

  return active;
}
