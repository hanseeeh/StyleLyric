"use client";

import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useViewportVersion } from "@/hooks/useViewportVersion";
import type { Word } from "@/lib/timing";

type Props = {
  words: Word[];
  /** Index kata yang distabilo, -1 = tidak ada. */
  activeIndex: number;
  /** lineIndex baris yang sedang dibaca, ditonjolkan; baris lain dipudarkan. */
  activeLine: number;
  marker: string;
};

const PAPER = "#f3efe6";
const INK = "#26231f";
/** Baris aktif dijaga di sekitar 45% tinggi layar. */
const FOCUS_RATIO = 0.45;

/** Seluruh lirik sebagai satu paragraf rata kiri-kanan. Di-memo supaya ratusan span tidak dirender ulang tiap kata. */
const Paragraph = memo(function Paragraph({ words }: { words: Word[] }) {
  return (
    <p className="text-justify font-serif text-[min(4.6vw,8vh)] leading-[1.3]">
      {words.map((word, i) =>
        word.text ? (
          <span key={i} data-word={i} data-line={word.lineIndex} className="page-word rounded-[0.15em] px-[0.08em]">
            {word.text}{" "}
          </span>
        ) : null,
      )}
    </p>
  );
});

/** Pindahkan class `className` dari elemen lama ke elemen-elemen baru di dalam container. */
function moveClass(container: HTMLElement, className: string, targets: NodeListOf<HTMLElement>) {
  container.querySelectorAll(`.${className}`).forEach((el) => el.classList.remove(className));
  targets.forEach((el) => el.classList.add(className));
}

/**
 * Gaya halaman buku: lirik mengalir seperti prosa. Baris yang sedang dinyanyikan ditonjolkan,
 * sisanya dipudarkan, kata aktif ditandai stabilo, dan halaman bergulir mengikuti baris.
 */
export default function PageDisplay({ words, activeIndex, activeLine, marker }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);
  const viewport = useViewportVersion();

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const lineWords = container.querySelectorAll<HTMLElement>(`[data-line="${activeLine}"]`);
    moveClass(container, "page-line-active", lineWords);
    moveClass(container, "page-word-active", container.querySelectorAll(`[data-word="${activeIndex}"]`));

    // Gulir supaya tengah baris aktif ada di titik fokus
    const first = lineWords[0];
    const last = lineWords[lineWords.length - 1];
    if (!first || !last) return;
    const lineCenter = (first.offsetTop + last.offsetTop + last.offsetHeight) / 2;
    setScrollY(window.innerHeight * FOCUS_RATIO - lineCenter);
  }, [activeIndex, activeLine, words, viewport]);

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ background: PAPER, color: INK, "--marker": marker } as CSSProperties}
    >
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
