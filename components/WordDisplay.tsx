"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useViewportVersion } from "@/hooks/useViewportVersion";
import type { Enter } from "@/lib/scenes";

type Props = {
  text: string | null;
  /** Ganti key = animasi masuk diputar ulang. */
  wordKey: number;
  enter: Enter;
  tilt: number;
  outline: boolean;
  /** Kata redup saat jeda pendek. */
  dimmed?: boolean;
  /** Mode rekam: kata berikutnya yang harus di-tap. */
  hint?: string | null;
};

const MEASURE_PX = 100;
const MAX_WIDTH_RATIO = 0.9;
const MAX_HEIGHT_RATIO = 0.6;
const DIMMED_OPACITY = 0.15;

export default function WordDisplay({ text, wordKey, enter, tilt, outline, dimmed, hint }: Props) {
  const measureRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState(MEASURE_PX);
  const viewport = useViewportVersion();

  // Ukur kata di font 100px, lalu skala supaya pas lebar dan tinggi layar
  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el || !text) return;
    const scale = Math.min(
      (window.innerWidth * MAX_WIDTH_RATIO) / (el.offsetWidth || 1),
      (window.innerHeight * MAX_HEIGHT_RATIO) / (el.offsetHeight || 1),
    );
    setFontSize(scale * MEASURE_PX);
  }, [text, viewport]);

  const textClass = `whitespace-nowrap font-display uppercase leading-none ${outline ? "text-outline" : ""}`;

  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <span
        ref={measureRef}
        aria-hidden
        className={`pointer-events-none invisible absolute ${textClass}`}
        style={{ fontSize: MEASURE_PX }}
      >
        {text}
      </span>

      {text && (
        <div
          className="transition-opacity duration-300"
          style={{ rotate: `${tilt}deg`, opacity: dimmed ? DIMMED_OPACITY : 1 }}
        >
          <span key={wordKey} className={`word-enter enter-${enter} block ${textClass}`} style={{ fontSize }}>
            {text}
          </span>
        </div>
      )}

      {hint && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 font-sans text-sm text-white">
          berikutnya: <span className="font-semibold">{hint}</span>
        </div>
      )}
    </div>
  );
}
