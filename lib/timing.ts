import type { Lyrics } from "./lyrics";
import { readJSON, readString, removeKey, writeJSON, writeString } from "./storage";

export type Word = {
  text: string;
  /** ms, dalam waktu lagu (sudah termasuk offset kalau dari tap) */
  start: number;
  end: number;
  lineIndex: number;
  indexInLine: number;
  isLineEnd: boolean;
  tapped?: boolean;
};

/** Waktu tap per index kata, null = belum direkam. */
export type Taps = (number | null)[];

const MS_PER_CHAR = 110;
const MIN_LINE_MS = 1200;
const MIN_WORD_SPAN_MS = 200;
const TAPPED_MAX_HOLD_MS = 3000;
const LAST_TAPPED_HOLD_MS = 1500;

const EDGE_PUNCTUATION = /^[("'“‘[]+|[,.;:)"'”’\]]+$/g;

function splitWords(text: string): string[] {
  return text
    .split(/\s+/)
    .map((w) => w.replace(EDGE_PUNCTUATION, "") || w)
    .filter(Boolean);
}

/** Bagi durasi baris ke tiap kata, proporsional panjang karakter. */
function pushLine(out: Word[], words: string[], start: number, duration: number, lineIndex: number) {
  const weights = words.map((w) => w.length + 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let t = start;
  words.forEach((text, i) => {
    const span = (duration * weights[i]) / totalWeight;
    out.push({
      text,
      start: t,
      end: t + span,
      lineIndex,
      indexInLine: i,
      isLineEnd: i === words.length - 1,
    });
    t += span;
  });
}

function wordsFromSynced(lines: { time: number; text: string }[], durationMs: number): Word[] {
  const out: Word[] = [];
  lines.forEach((line, i) => {
    const words = splitWords(line.text);
    if (!words.length) {
      // Baris kosong di LRC = penanda jeda
      out.push({ text: "", start: line.time, end: line.time, lineIndex: i, indexInLine: 0, isLineEnd: true });
      return;
    }
    const nextLineAt = i + 1 < lines.length ? lines[i + 1].time : durationMs;
    // Durasi dibatasi supaya kata tidak melar sepanjang jeda instrumental
    const natural = Math.max(MIN_LINE_MS, words.join(" ").length * MS_PER_CHAR);
    const duration = Math.max(MIN_WORD_SPAN_MS, Math.min(nextLineAt - line.time, natural));
    pushLine(out, words, line.time, duration, i);
  });
  return out;
}

/** Lirik tanpa timestamp: baris disebar merata sepanjang lagu. Kasar, bisa dikoreksi lewat tap. */
function wordsFromPlain(lines: string[], durationMs: number): Word[] {
  const out: Word[] = [];
  const weight = (line: string) => line.length + 8;
  const totalWeight = lines.reduce((sum, l) => sum + weight(l), 0);
  const usable = durationMs * 0.9;
  let t = durationMs * 0.05;
  lines.forEach((line, i) => {
    const span = (usable * weight(line)) / totalWeight;
    const words = splitWords(line);
    if (words.length) pushLine(out, words, t, span * 0.9, i);
    t += span;
  });
  return out;
}

export function buildWords(lyrics: Lyrics, durationMs: number): Word[] {
  if (lyrics.kind === "synced") return wordsFromSynced(lyrics.lines, durationMs);
  if (lyrics.kind === "plain") return wordsFromPlain(lyrics.lines, durationMs);
  return [];
}

/** Timpa timing default dengan hasil tap, lalu jaga start tetap urut (syarat binary search). */
export function applyTaps(base: Word[], taps: Taps): Word[] {
  const words = base.map((w, i): Word => {
    const t = taps[i];
    return t == null ? { ...w } : { ...w, start: t, end: t + (w.end - w.start), tapped: true };
  });

  for (let i = 1; i < words.length; i++) {
    if (words[i].start >= words[i - 1].start) continue;
    const span = words[i].end - words[i].start;
    words[i].start = words[i - 1].start;
    words[i].end = words[i].start + span;
  }

  words.forEach((w, i) => {
    if (!w.tapped) return;
    const next = words[i + 1];
    w.end = next ? Math.min(next.start, w.start + TAPPED_MAX_HOLD_MS) : w.start + LAST_TAPPED_HOLD_MS;
  });

  return words;
}

/** Index kata terakhir dengan start <= pos, atau -1. */
export function findActive(words: Word[], pos: number): number {
  let lo = 0;
  let hi = words.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].start <= pos) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/** Index kata ber-teks pertama mulai dari `from` ke arah `step`, atau -1. */
export function seekLyric(words: Word[], from: number, step: 1 | -1): number {
  for (let i = from; i >= 0 && i < words.length; i += step) {
    if (words[i].text) return i;
  }
  return -1;
}

/** Satu baris lirik: index kata pertama dan terakhir (inklusif) di array words. */
export type LineGroup = { lineIndex: number; first: number; last: number };

/** Kelompokkan kata ber-teks per baris. Baris kosong (penanda jeda) dilewati. */
export function groupLines(words: Word[]): LineGroup[] {
  const lines: LineGroup[] = [];
  words.forEach((word, i) => {
    if (!word.text) return;
    const current = lines[lines.length - 1];
    if (current?.lineIndex === word.lineIndex) current.last = i;
    else lines.push({ lineIndex: word.lineIndex, first: i, last: i });
  });
  return lines;
}

/** Posisi baris di `lines` yang memuat lineIndex, atau baris pertama setelahnya. */
export function findLine(lines: LineGroup[], lineIndex: number): number {
  const exact = lines.findIndex((l) => l.lineIndex >= lineIndex);
  return exact < 0 ? lines.length - 1 : exact;
}

// ---------- penyimpanan per lagu ----------

type StoredTaps = { wordCount: number; taps: Taps };

const tapsKey = (trackId: string) => `taps.${trackId}`;
const offsetKey = (trackId: string) => `offset.${trackId}`;

export function loadTaps(trackId: string, wordCount: number): Taps {
  const stored = readJSON<StoredTaps>(tapsKey(trackId));
  // Jumlah kata berubah = lirik di LRCLIB berubah, rekaman lama tidak cocok lagi
  return stored?.wordCount === wordCount ? stored.taps : [];
}

export function saveTaps(trackId: string, wordCount: number, taps: Taps): void {
  if (taps.every((t) => t == null)) removeKey(tapsKey(trackId));
  else writeJSON(tapsKey(trackId), { wordCount, taps } satisfies StoredTaps);
}

export function loadOffset(trackId: string): number {
  const value = Number(readString(offsetKey(trackId)));
  return Number.isFinite(value) ? value : 0;
}

export function saveOffset(trackId: string, ms: number): void {
  if (ms === 0) removeKey(offsetKey(trackId));
  else writeString(offsetKey(trackId), String(ms));
}
