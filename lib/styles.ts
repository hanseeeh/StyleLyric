import { readString, writeString } from "./storage";

/** Cara lirik ditampilkan. */
export type DisplayStyle = "classic" | "poster" | "frames" | "karaoke" | "page";
/** Pilihan user: gaya tertentu, atau "auto" = dipilih per lagu. */
export type StyleChoice = "auto" | DisplayStyle;

const DISPLAY_STYLES: DisplayStyle[] = ["classic", "poster", "frames", "karaoke", "page"];
const STYLE_CHOICES: StyleChoice[] = ["auto", ...DISPLAY_STYLES];
const STORAGE_KEY = "style";

export const STYLE_LABEL: Record<StyleChoice, string> = {
  auto: "auto (beda tiap lagu)",
  classic: "klasik (kata per kata awal)",
  poster: "poster",
  frames: "frames",
  karaoke: "karaoke",
  page: "halaman buku",
};

export function resolveStyle(choice: StyleChoice, seed: number): DisplayStyle {
  return choice === "auto" ? DISPLAY_STYLES[seed % DISPLAY_STYLES.length] : choice;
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
