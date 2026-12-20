export type RGB = [number, number, number];

/** Satu set warna untuk satu baris: latar, teks, dan aksen (outline, bayangan, highlight). */
export type Combo = { bg: string; fg: string; accent: string };

export type ColorMode = "mix" | "album" | "preset";
export const COLOR_MODES: ColorMode[] = ["mix", "album", "preset"];
export const COLOR_MODE_LABEL: Record<ColorMode, string> = {
  mix: "campur cover + heboh",
  album: "dari cover album",
  preset: "heboh",
};

/** Kontras minimum teks raksasa (WCAG large text = 3). */
const MIN_CONTRAST = 3;

/** Kombinasi tabrak warna yang sengaja ramai. Semua lolos kontras >= 3 (dicek di checkContrast). */
export const PRESET_COMBOS: Combo[] = [
  { bg: "#2323ff", fg: "#f4ff3a", accent: "#ff7ae0" }, // biru listrik + kuning asam
  { bg: "#ff2e88", fg: "#0b0b3b", accent: "#dfff4f" }, // pink panas + navy + lime
  { bg: "#c6ff00", fg: "#14002e", accent: "#d4006a" }, // lime + ungu gelap + magenta
  { bg: "#ff5a1f", fg: "#1b0080", accent: "#ffffff" }, // oranye + ultramarine + putih
  { bg: "#0d0d0d", fg: "#39ff14", accent: "#ff4fc3" }, // hitam + hijau neon
  { bg: "#6a1bff", fg: "#ffe600", accent: "#5ff6ff" }, // ungu + kuning
  { bg: "#00e0c6", fg: "#3a0019", accent: "#c4003d" }, // tosca + merah tua
  { bg: "#ffe600", fg: "#c4001f", accent: "#0035d9" }, // kuning + merah
  { bg: "#e8001c", fg: "#ffffff", accent: "#ffe14d" }, // merah + putih
  { bg: "#f2f0e9", fg: "#0a0a0a", accent: "#e0006f" }, // kertas + hitam
  { bg: "#0039e6", fg: "#ffb3dc", accent: "#fff200" }, // kobalt + pink
  { bg: "#ff8fd8", fg: "#1d0099", accent: "#006b3c" }, // permen karet + biru
];

/** Warna stabilo untuk gaya "page". */
export const HIGHLIGHTERS = ["#f5ff3b", "#ff9ee6", "#b6ff5c", "#ffbf5e", "#8df6ff"];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 1) + 1) % 1;
  const channel = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** Relative luminance WCAG. */
export function luminance(hex: string): number {
  const linear = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Teks hitam/putih yang paling kontras di atas `bg`. */
export function textOn(bg: string): string {
  return luminance(bg) > 0.179 ? "#0a0a0a" : "#fafafa";
}

/** Geser terang-gelap `color` sampai kontrasnya dengan `bg` cukup, hue tetap dipertahankan. */
export function ensureContrast(color: string, bg: string, min = MIN_CONTRAST): string {
  if (contrast(color, bg) >= min) return color;
  const [h, s, l] = rgbToHsl(hexToRgb(color));
  const bgLum = luminance(bg);
  const lighten = 1.05 / (bgLum + 0.05) > (bgLum + 0.05) / 0.05;
  for (let step = 1; step <= 20; step++) {
    const t = step / 20;
    const candidate = hslToHex(h, s, lighten ? l + (1 - l) * t : l * (1 - t));
    if (contrast(candidate, bg) >= min) return candidate;
  }
  return lighten ? "#ffffff" : "#000000";
}

/** Warna dominan cover: bucket warna, diberi bobot saturasi supaya tidak selalu abu-abu. */
export async function dominantColor(url: string): Promise<RGB> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();

  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas tidak tersedia");
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;

  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    bucket.n++;
    buckets.set(key, bucket);
  }

  let best: RGB = [40, 40, 40];
  let bestScore = -1;
  for (const bucket of buckets.values()) {
    const color: RGB = [bucket.r / bucket.n, bucket.g / bucket.n, bucket.b / bucket.n];
    const [, s, l] = rgbToHsl(color);
    const score = bucket.n * (0.25 + s) * (l > 0.08 && l < 0.92 ? 1 : 0.2);
    if (score > bestScore) {
      bestScore = score;
      best = color;
    }
  }
  return best.map(Math.round) as RGB;
}

function makeCombo(bg: string, fgHue: number, accentHue: number): Combo {
  return {
    bg,
    fg: ensureContrast(hslToHex(fgHue, 1, 0.6), bg),
    accent: ensureContrast(hslToHex(accentHue, 1, 0.55), bg),
  };
}

/** Kombinasi dari warna cover: hue cover ditabrakkan dengan komplemen dan triad-nya. */
export function albumCombos(rgb: RGB): Combo[] {
  const [h, s0, l0] = rgbToHsl(rgb);
  if (s0 < 0.12) return []; // cover hampir abu-abu, pakai preset saja
  const s = Math.max(0.8, s0);
  return [
    makeCombo(hslToHex(h, s, clamp(l0, 0.4, 0.55)), h + 0.5, h + 0.33),
    makeCombo(hslToHex(h + 0.5, s, 0.5), h, h + 0.17),
    makeCombo(hslToHex(h, s, 0.1), h + 0.15, h + 0.5),
    makeCombo(hslToHex(h + 0.33, s, 0.55), h + 0.83, h),
    makeCombo(hslToHex(h, 0.4, 0.93), h, h + 0.5),
    makeCombo(hslToHex(h + 0.66, s, 0.45), h + 0.16, h + 0.5),
  ];
}

export function combosFor(mode: ColorMode, album: RGB | null): Combo[] {
  const fromAlbum = album ? albumCombos(album) : [];
  if (mode === "preset" || !fromAlbum.length) return PRESET_COMBOS;
  if (mode === "album") return fromAlbum;
  return fromAlbum.flatMap((combo, i) => [combo, PRESET_COMBOS[(i * 2) % PRESET_COMBOS.length]]);
}

/** Tukar latar dan teks, untuk efek strobe. */
export const invertCombo = ({ bg, fg, accent }: Combo): Combo => ({ bg: fg, fg: bg, accent });
