"use client";

import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useViewportVersion } from "@/hooks/useViewportVersion";
import type { Word } from "@/lib/timing";

type Props = {
  words: Word[];
  /** Index kata yang distabilo, -1 = tidak ada. */
  activeIndex: number;
  marker: string;
};

const PAPER = "#f3efe6";
const INK = "#26231f";
/** Kata aktif dijaga di sekitar 45% tinggi layar. */
const FOCUS_RATIO = 0.45;

/** Seluruh lirik sebagai satu paragraf. Di-memo supaya ratusan span tidak dirender ulang tiap kata. */
const Paragraph = memo(function Paragraph({ words }: { words: Word[] }) {
  return (
    <p className="font-serif text-[min(4.6vw,8vh)] leading-[1.3]">
      {words.map((word, i) =>
        word.text ? (
          <span key={i} data-word={i} className="page-word rounded-[0.15em] px-[0.08em]">
            {word.text}{" "}
          </span>
        ) : null,
      )}
    </p>
  );
});

/** Gaya halaman buku: lirik mengalir seperti prosa, kata aktif ditandai stabilo dan halaman bergulir. */
export default function PageDisplay({ words, activeIndex, marker }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);
  const viewport = useViewportVersion();

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.querySelector(".page-word-active")?.classList.remove("page-word-active");
    const active = container.querySelector<HTMLElement>(`[data-word="${activeIndex}"]`);
    if (!active) return;
    active.classList.add("page-word-active");
    setScrollY(window.innerHeight * FOCUS_RATIO - active.offsetTop - active.offsetHeight / 2);
  }, [activeIndex, words, viewport]);

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: PAPER, color: INK, "--marker": marker } as CSSProperties}>
      <div
        ref={containerRef}
        className="px-[5vw] transition-transform duration-500 ease-out"
        style={{ transform: `translateY(${scrollY}px)` }}
      >
        <Paragraph words={words} />
      </div>
    </div>
  );
}
