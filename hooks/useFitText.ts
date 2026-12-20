'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useViewportVersion } from './useViewportVersion';

export const MEASURE_PX = 100;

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
