"use client";

import type { CSSProperties } from "react";
import { contrast, type Combo } from "@/lib/color";
import type { Word } from "@/lib/timing";

type Props = {
  combo: Combo;
  /** Kata-kata baris yang sedang dinyanyikan. */
  line: Word[];
  lineKey: number;
  /** Index (di array words) kata aktif, -1 kalau belum ada / sedang jeda. */
  activeIndex: number;
  /** Index (di array words) kata pertama `line`, untuk mencocokkan activeIndex. */
  firstIndex: number;
  /** Baris-baris berikutnya, ditampilkan pudar. */
  upcoming: Word[][];
};

const joinLine = (words: Word[]) => words.map((w) => w.text).join(" ");

/** Gaya karaoke: satu baris tebal, kata aktif disapu stabilo, baris berikutnya pudar di bawah. */
export default function KaraokeDisplay({ combo, line, lineKey, activeIndex, firstIndex, upcoming }: Props) {
  // Teks di atas stabilo memakai warna (teks atau latar) yang paling kontras dengan aksen
  const onAccent = contrast(combo.fg, combo.accent) >= contrast(combo.bg, combo.accent) ? combo.fg : combo.bg;

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3vh] px-[7vw] text-center font-sans font-black leading-[1.05] tracking-tight">
      <p key={lineKey} className="word-enter enter-rise text-balance text-[min(8.5vw,15vh)]">
        {line.map((word, i) => {
          const index = firstIndex + i;
          const isActive = index === activeIndex;
          const style = isActive
            ? ({ "--sweep-ms": `${Math.max(120, word.end - word.start)}ms`, color: onAccent } as CSSProperties)
            : undefined;
          return (
            <span key={index}>
              <span className={isActive ? "karaoke-sweep" : undefined} style={style}>
                {word.text}
              </span>{" "}
            </span>
          );
        })}
      </p>

      {upcoming.map((next, i) => (
        <p key={`${lineKey}-${i}`} className="text-balance text-[min(6vw,10vh)] opacity-[0.14]">
          {joinLine(next)}
        </p>
      ))}
    </div>
  );
}
