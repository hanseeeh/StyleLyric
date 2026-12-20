"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useViewportVersion } from "./useViewportVersion";

export const MEASURE_PX = 100;

/**
 * Hitung font-size supaya `text` muat di (lebar layar × maxWidth, tinggi layar × maxHeight).
 * Pasang `measureRef` ke elemen tak terlihat yang merender teks yang sama di font-size MEASURE_PX.
 */
export function useFitText(text: string | null, maxWidth: number, maxHeight: number) {
  const measureRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState(MEASURE_PX);
  const viewport = useViewportVersion();

  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el || !text) return;
    const scale = Math.min(
      (window.innerWidth * maxWidth) / (el.offsetWidth || 1),
      (window.innerHeight * maxHeight) / (el.offsetHeight || 1),
    );
    setFontSize(scale * MEASURE_PX);
  }, [text, viewport, maxWidth, maxHeight]);

  return { measureRef, fontSize };
}
