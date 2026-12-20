"use client";

import { useEffect, useMemo, useState } from "react";
import { applyTaps, findActive, loadTaps, saveTaps, seekLyric, type Taps, type Word } from "@/lib/timing";

const NO_TAPS: Taps = [];

/**
 * Mode rekam tap: tiap Space menandai waktu kata berikutnya.
 * Mengembalikan kata dengan timing tap yang sudah diterapkan.
 */
export function useTapRecorder(trackId: string | null, baseWords: Word[], getPos: () => number | null) {
  const wordCount = baseWords.length;
  const key = trackId ? `${trackId}:${wordCount}` : "";
  const [stored, setStored] = useState({ key: "", taps: NO_TAPS });
  const [recording, setRecording] = useState(false);
  const [pointer, setPointer] = useState(0);

  useEffect(() => {
    setStored({ key, taps: trackId ? loadTaps(trackId, wordCount) : NO_TAPS });
    setRecording(false);
  }, [key, trackId, wordCount]);

  const taps = stored.key === key ? stored.taps : NO_TAPS;
  const words = useMemo(() => applyTaps(baseWords, taps), [baseWords, taps]);
  const tappedCount = useMemo(() => taps.filter((t) => t != null).length, [taps]);
  const lastTapped = seekLyric(words, pointer - 1, -1);

  const nextLyricFrom = (i: number) => {
    const next = seekLyric(words, i, 1);
    return next < 0 ? words.length : next;
  };

  const persist = (next: Taps) => {
    if (!trackId) return;
    const normalized = Array.from({ length: wordCount }, (_, i) => next[i] ?? null);
    setStored({ key, taps: normalized });
    saveTaps(trackId, wordCount, normalized);
  };

  const setTap = (index: number, value: number | null) => {
    const next = [...taps];
    next[index] = value;
    persist(next);
  };

  return {
    words,
    tappedCount,
    recording,
    pointer,
    lastTapped,
    nextText: words[pointer]?.text ?? "(selesai)",

    start(): boolean {
      const pos = getPos();
      if (pos == null || !words.length) return false;
      setPointer(nextLyricFrom(findActive(words, pos) + 1));
      setRecording(true);
      return true;
    },

    stop() {
      setRecording(false);
    },

    /** false kalau semua kata sudah direkam. */
    tap(): boolean {
      const pos = getPos();
      if (pos == null || pointer >= words.length) return false;
      setTap(pointer, Math.round(pos));
      setPointer(nextLyricFrom(pointer + 1));
      return true;
    },

    undo() {
      if (lastTapped < 0) return;
      setTap(lastTapped, null);
      setPointer(lastTapped);
    },

    clear() {
      persist(NO_TAPS);
    },
  };
}
