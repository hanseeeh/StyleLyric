import type { Lyrics } from "./lyrics";

export type Word = {
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  tapped?: boolean;
};

export type Taps = (number | null)[];

const MS_PER_CHAR = 110;
const MIN_LINE_MS = 1200;
const TAPPED_MAX_HOLD_MS = 3000;

const splitWords = (text: string) =>
  text
    .split(/\s+/)
    .map((w) => w.replace(/^[("'“‘[]+|[,.;:)"'”’\]]+$/g, "") || w)
    .filter(Boolean);

function distribute(out: Word[], words: string[], start: number, dur: number, lineIndex: number) {
  const weights = words.map((w) => w.length + 1);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = start;
  words.forEach((text, i) => {
    const d = (dur * weights[i]) / total;
    out.push({ text, start: t, end: t + d, lineIndex });
    t += d;
  });
}

/** Timing default: kata dalam satu baris dibagi proporsional panjang karakter. */
export function buildWords(lyrics: Lyrics, durationMs: number): Word[] {
  const out: Word[] = [];

  if (lyrics.kind === "synced") {
    const lines = lyrics.lines;
    lines.forEach((ln, i) => {
      const next = i + 1 < lines.length ? lines[i + 1].time : durationMs;
      const words = splitWords(ln.text);
      if (!words.length) {
        out.push({ text: "", start: ln.time, end: ln.time, lineIndex: i });
        return;
      }
      // Batasi durasi baris supaya kata tidak melar di jeda instrumental panjang
      const natural = Math.max(MIN_LINE_MS, words.join(" ").length * MS_PER_CHAR);
      const dur = Math.max(200, Math.min(next - ln.time, natural));
      distribute(out, words, ln.time, dur, i);
    });
  } else if (lyrics.kind === "plain") {
    // Tanpa timestamp: sebar baris merata sepanjang lagu (estimasi kasar, bisa dikoreksi lewat tap)
    const lines = lyrics.lines;
    const weight = (l: string) => l.length + 8;
    const total = lines.reduce((a, l) => a + weight(l), 0);
    const usable = durationMs * 0.9;
    let t = durationMs * 0.05;
    lines.forEach((ln, i) => {
      const d = (usable * weight(ln)) / total;
      const words = splitWords(ln);
      if (words.length) distribute(out, words, t, d * 0.9, i);
      t += d;
    });
  }

  return out;
}

/** Timpa timing default dengan hasil rekaman tap, lalu pastikan start tetap urut (untuk binary search). */
export function applyTaps(base: Word[], taps: Taps): Word[] {
  const ws = base.map((w, i): Word => {
    const t = taps[i];
    return t == null ? { ...w } : { ...w, start: t, end: t + (w.end - w.start), tapped: true };
  });

  for (let i = 1; i < ws.length; i++) {
    if (ws[i].start < ws[i - 1].start) {
      const d = ws[i].end - ws[i].start;
      ws[i].start = ws[i - 1].start;
      ws[i].end = ws[i].start + d;
    }
  }

  for (let i = 0; i < ws.length; i++) {
    if (!ws[i].tapped) continue;
    const next = ws[i + 1];
    ws[i].end = next ? Math.min(next.start, ws[i].start + TAPPED_MAX_HOLD_MS) : ws[i].start + 1500;
  }

  return ws;
}

/** Index kata terakhir dengan start <= pos, atau -1. */
export function findActive(words: Word[], pos: number): number {
  let lo = 0;
  let hi = words.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].start <= pos) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

export function formatTime(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const t = Math.floor((total * 10) % 10);
  return `${m}:${String(s).padStart(2, "0")}.${t}`;
}

// ---- penyimpanan per track id (localStorage) ----

type StoredTaps = { n: number; taps: Taps };

export function loadTaps(trackId: string, wordCount: number): Taps {
  try {
    const raw = localStorage.getItem(`stylelyric.taps.${trackId}`);
    if (!raw) return [];
    const s = JSON.parse(raw) as StoredTaps;
    // Kalau jumlah kata berubah (lirik di LRCLIB berubah), rekaman lama tidak valid
    return s.n === wordCount ? s.taps : [];
  } catch {
    return [];
  }
}

export function saveTaps(trackId: string, wordCount: number, taps: Taps) {
  const key = `stylelyric.taps.${trackId}`;
  if (taps.every((t) => t == null)) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify({ n: wordCount, taps } satisfies StoredTaps));
}

export function loadOffset(trackId: string): number {
  const v = Number(localStorage.getItem(`stylelyric.offset.${trackId}`));
  return Number.isFinite(v) ? v : 0;
}

export function saveOffset(trackId: string, ms: number) {
  const key = `stylelyric.offset.${trackId}`;
  if (ms === 0) localStorage.removeItem(key);
  else localStorage.setItem(key, String(ms));
}
