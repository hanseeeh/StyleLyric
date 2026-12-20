export type RGB = [number, number, number];

export const PRESET = [
  "#ff3b30",
  "#ffd60a",
  "#0a84ff",
  "#30d158",
  "#bf5af2",
  "#ff375f",
  "#ff9f0a",
  "#f2f2f2",
  "#101010",
  "#64d2ff",
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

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
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Warna dominan cover: bucket warna, diberi bobot saturasi supaya tidak selalu abu-abu. */
export async function dominantColor(url: string): Promise<RGB> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();

  const N = 32;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas tidak tersedia");
  ctx.drawImage(img, 0, 0, N, N);
  const data = ctx.getImageData(0, 0, N, N).data;

  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bk = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
    bk.r += r;
    bk.g += g;
    bk.b += b;
    bk.n++;
    buckets.set(key, bk);
  }

  let best: RGB = [40, 40, 40];
  let bestScore = -1;
  for (const bk of buckets.values()) {
    const c: RGB = [bk.r / bk.n, bk.g / bk.n, bk.b / bk.n];
    const [, s, l] = rgbToHsl(c);
    const score = bk.n * (0.25 + s) * (l > 0.08 && l < 0.92 ? 1 : 0.2);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best.map(Math.round) as RGB;
}

/** Palet beberapa warna turunan dari warna dominan, dipakai bergantian per baris. */
export function linePalette(rgb: RGB): string[] {
  const [h, s0, l0] = rgbToHsl(rgb);
  if (s0 < 0.12) {
    return [
      hslToHex(0, 0, 0.08),
      hslToHex(0, 0, 0.92),
      hslToHex(h, s0, clamp(l0, 0.3, 0.6)),
      hslToHex(0, 0, 0.2),
      hslToHex(0, 0, 0.75),
    ];
  }
  const s = Math.max(0.55, s0);
  return [
    hslToHex(h, s, clamp(l0, 0.35, 0.6)),
    hslToHex(h, s, 0.15),
    hslToHex(h + 0.5, s * 0.9, 0.55),
    hslToHex(h, s * 0.5, 0.88),
    hslToHex(h + 0.08, s, 0.42),
    hslToHex(h - 0.08, s, 0.28),
  ];
}

/** Warna teks hitam/putih berdasarkan luminance latar (ambang WCAG). */
export function textOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.179 ? "#0a0a0a" : "#fafafa";
}
