"use client";

import { useEffect, useRef, useState } from "react";
import { findActive, seekLyric, type Word } from "@/lib/timing";

/** Setelah kata selesai, tunggu sebentar sebelum dianggap jeda. */
const GAP_LINGER_MS = 800;
/** Jeda lebih panjang dari ini dapat visual instrumental. */
const LONG_GAP_MS = 4000;

export type Gap = {
  /** Naik tiap jeda baru, dipakai untuk memilih variasi visual. */
  id: number;
  long: boolean;
  /** Waktu kata berikutnya, null kalau lirik sudah habis. */
  nextStart: number | null;
  nextLine: number;
};

type ActiveWord = { index: number; gap: Gap | null };

/**
 * Loop requestAnimationFrame: cari kata aktif dari posisi lagu.
 * State hanya di-update saat kata atau status jeda berubah, bukan tiap frame.
 */
export function useActiveWord(
  words: Word[],
  getPos: () => number | null,
  onFrame?: (pos: number) => void,
): ActiveWord {
  const [state, setState] = useState<ActiveWord>({ index: -1, gap: null });
  const onFrameRef = useRef(onFrame);
  const gapSeq = useRef(0);

  useEffect(() => {
    onFrameRef.current = onFrame;
  });

  useEffect(() => {
    let raf = 0;
    let last: ActiveWord | null = null;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const pos = getPos();
      if (pos == null) return;
      onFrameRef.current?.(pos);

      const index = findActive(words, pos);
      const word = words[index];
      const inGap = !word?.text || pos > word.end + GAP_LINGER_MS;
      if (last && last.index === index && (last.gap !== null) === inGap) return;

      let gap: Gap | null = null;
      if (inGap) {
        const next = seekLyric(words, index + 1, 1);
        const nextStart = next >= 0 ? words[next].start : null;
        gap = last?.gap
          ? { ...last.gap, nextStart } // masih jeda yang sama, jangan ganti visual
          : {
              id: ++gapSeq.current,
              long: nextStart == null || nextStart - pos > LONG_GAP_MS,
              nextStart,
              nextLine: next >= 0 ? words[next].lineIndex : (word?.lineIndex ?? -1) + 1,
            };
      }

      last = { index, gap };
      setState(last);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [words, getPos]);

  return state;
}
