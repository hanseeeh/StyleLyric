"use client";

import { useLayoutEffect, useRef, useState } from "react";

type Props = {
  text: string | null;
  wordKey: number;
  bg: string;
  fg: string;
  /** Mode rekam: kata berikutnya yang harus di-tap */
  hint?: string | null;
};

const MAX_W = 0.9;
const MAX_H = 0.6;

export default function WordDisplay({ text, wordKey, bg, fg, hint }: Props) {
  const measureRef = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState(100);
  const [viewportTick, setViewportTick] = useState(0);

  useLayoutEffect(() => {
    const bump = () => setViewportTick((v) => v + 1);
    window.addEventListener("resize", bump);
    document.fonts?.ready.then(bump);
    return () => window.removeEventListener("resize", bump);
  }, []);

  // Ukur kata di font-size 100px, lalu skala supaya pas lebar/tinggi layar
  useLayoutEffect(() => {
    const m = measureRef.current;
    if (!m || !text) return;
    const w = m.offsetWidth || 1;
    const h = m.offsetHeight || 1;
    setSize(Math.min((window.innerWidth * MAX_W) / w, (window.innerHeight * MAX_H) / h) * 100);
  }, [text, viewportTick]);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center overflow-hidden transition-colors duration-100"
      style={{ background: bg, color: fg }}
    >
      <span
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute whitespace-nowrap font-display uppercase leading-none"
        style={{ fontSize: 100 }}
      >
        {text}
      </span>

      {text ? (
        <span
          key={wordKey}
          className="word-in whitespace-nowrap font-display uppercase leading-none"
          style={{ fontSize: size }}
        >
          {text}
        </span>
      ) : (
        <span className="text-4xl tracking-[0.5em] opacity-40">•••</span>
      )}

      {hint && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 font-sans text-sm text-white">
          berikutnya: <span className="font-semibold">{hint}</span>
        </div>
      )}
    </div>
  );
}
