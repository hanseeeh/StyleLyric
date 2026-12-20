import { hashString } from "./scenes";
import { readString, writeString } from "./storage";
import type { LineGroup, Word } from "./timing";

/** Cara lirik ditampilkan. */
export type DisplayStyle = "classic" | "poster" | "frames" | "karaoke" | "page";
/** Pilihan user: satu gaya tetap, atau "auto" = gaya dicampur di dalam satu lagu. */
export type StyleChoice = "auto" | DisplayStyle;

/** Gaya per lineIndex untuk satu lagu. */
export type StylePlan = Map<number, DisplayStyle>;

const DISPLAY_STYLES: DisplayStyle[] = ["classic", "poster", "frames", "karaoke", "page"];
const STYLE_CHOICES: StyleChoice[] = ["auto", ...DISPLAY_STYLES];
const STORAGE_KEY = "style";

/** Bobot kemunculan di mode auto. Halaman buku sengaja jarang, cuma selingan. */
const AUTO_WEIGHTS: [DisplayStyle, number][] = [
  ["poster", 4],
  ["classic", 3],
  ["frames", 2],
  ["karaoke", 2],
  ["page", 1],
];
/** Gaya berganti paling lambat tiap sekian baris. */
const MAX_LINES_PER_SEGMENT = 4;
/** Jeda antar baris sepanjang ini dianggap pergantian bagian lagu, gaya ikut berganti. */
const SECTION_BREAK_MS = 3000;

export const STYLE_LABEL: Record<StyleChoice, string> = {
  auto: "campur (ganti tiap beberapa baris)",
  classic: "klasik (kata per kata awal)",
  poster: "poster",
  frames: "frames",
  karaoke: "karaoke",
  page: "halaman buku",
};

/** Pilih gaya berbobot untuk satu segmen, tidak pernah sama dengan segmen sebelumnya. */
function pickStyle(seed: number, segment: number, previous: DisplayStyle | null): DisplayStyle {
  const pool = AUTO_WEIGHTS.filter(([style]) => style !== previous);
  const total = pool.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = hashString(`${seed}:${segment}`) % total;
  for (const [style, weight] of pool) {
    if (roll < weight) return style;
    roll -= weight;
  }
  return pool[0][0];
}

/**
 * Bagi lagu jadi segmen beberapa baris, tiap segmen dapat gaya berbeda.
 * Segmen juga dipotong di jeda panjang, supaya gaya berganti di pergantian bagian lagu.
 */
export function planStyles(choice: StyleChoice, lines: LineGroup[], words: Word[], seed: number): StylePlan {
  const plan: StylePlan = new Map();
  if (choice !== "auto") {
    lines.forEach((line) => plan.set(line.lineIndex, choice));
    return plan;
  }

  let segment = 0;
  let linesInSegment = 0;
  let style = pickStyle(seed, segment, null);
  let previousEnd = -Infinity;

  for (const line of lines) {
    const start = words[line.first].start;
    const sectionBreak = linesInSegment > 0 && start - previousEnd > SECTION_BREAK_MS;
    if (linesInSegment >= MAX_LINES_PER_SEGMENT || sectionBreak) {
      segment++;
      linesInSegment = 0;
      style = pickStyle(seed, segment, style);
    }
    plan.set(line.lineIndex, style);
    linesInSegment++;
    previousEnd = words[line.last].end;
  }
  return plan;
}

export function nextStyleChoice(choice: StyleChoice): StyleChoice {
  return STYLE_CHOICES[(STYLE_CHOICES.indexOf(choice) + 1) % STYLE_CHOICES.length];
}

export function loadStyleChoice(): StyleChoice {
  const saved = readString(STORAGE_KEY) as StyleChoice | null;
  return saved && STYLE_CHOICES.includes(saved) ? saved : "auto";
}

export function saveStyleChoice(choice: StyleChoice): void {
  writeString(STORAGE_KEY, choice);
}
