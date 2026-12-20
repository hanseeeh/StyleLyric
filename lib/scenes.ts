import type { Word } from "./timing";

/** Nama animasi masuk kata, dipetakan ke class `.enter-<nama>` di globals.css. */
export type Enter =
  | "pop"
  | "rise"
  | "drop"
  | "slam"
  | "stretch"
  | "squash"
  | "blur"
  | "sweep-left"
  | "sweep-right"
  | "flip";

/** Transisi warna latar, class `.wipe-<nama>`. "cut" = ganti langsung tanpa animasi. */
export type Wipe = "circle" | "left" | "right" | "up" | "down" | "cut";

/** solid = warna teks biasa, accent = warna aksen, outline = garis tepi, shadow = bayangan tebal warna aksen. */
export type TextStyle = "solid" | "accent" | "outline" | "shadow";

export type Place = "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";

/** Gaya satu baris lirik untuk tampilan poster: semua kata di baris itu memakai scene yang sama. */
export type Scene = {
  wipe: Wipe;
  /** Kemiringan kata dalam derajat. */
  tilt: number;
  text: TextStyle;
  place: Place;
  /** Kata ganjil menukar warna latar dan teks, seperti lampu strobo. */
  strobe: boolean;
  enter: (word: Word) => Enter;
};

const always = (enter: Enter) => () => enter;
const alternate = (even: Enter, odd: Enter) => (word: Word) => (word.indexInLine % 2 ? odd : even);

const SCENES: Scene[] = [
  { wipe: "circle", tilt: 0, text: "solid", place: "center", strobe: false, enter: always("pop") },
  { wipe: "left", tilt: 0, text: "shadow", place: "center", strobe: false, enter: alternate("sweep-left", "sweep-right") },
  { wipe: "up", tilt: -4, text: "solid", place: "top-left", strobe: false, enter: always("rise") },
  { wipe: "down", tilt: 3, text: "accent", place: "bottom-right", strobe: false, enter: always("drop") },
  { wipe: "circle", tilt: 0, text: "outline", place: "center", strobe: false, enter: always("blur") },
  { wipe: "right", tilt: 0, text: "solid", place: "center", strobe: true, enter: alternate("stretch", "squash") },
  { wipe: "up", tilt: 0, text: "shadow", place: "top-right", strobe: false, enter: always("flip") },
  { wipe: "left", tilt: -2, text: "outline", place: "bottom-left", strobe: false, enter: alternate("pop", "rise") },
  { wipe: "circle", tilt: 0, text: "accent", place: "center", strobe: true, enter: alternate("pop", "stretch") },
  { wipe: "right", tilt: 5, text: "shadow", place: "center", strobe: false, enter: always("sweep-right") },
];

/** Tampilan kata per kata versi awal: pop di tengah, teks solid, warna ganti langsung. */
export const CLASSIC_SCENE: Scene = {
  wipe: "cut",
  tilt: 0,
  text: "solid",
  place: "center",
  strobe: false,
  enter: always("pop"),
};

/** Koprima dengan jumlah scene, jadi dua baris berurutan tidak pernah dapat scene yang sama. */
const SCENE_STEP = 3;
/** Kata penutup baris yang cukup panjang dapat penekanan "slam". */
const EMPHASIS_MIN_LENGTH = 4;

export function sceneForLine(seed: number, lineIndex: number): Scene {
  return SCENES[(seed + lineIndex * SCENE_STEP) % SCENES.length];
}

export const isEmphasis = (word: Word): boolean => word.isLineEnd && word.text.length >= EMPHASIS_MIN_LENGTH;

export function enterFor(scene: Scene, word: Word): Enter {
  return isEmphasis(word) ? "slam" : scene.enter(word);
}

/** Kata ganjil di scene strobe tampil dengan warna terbalik. */
export const isStrobed = (scene: Scene, word: Word): boolean => scene.strobe && word.indexInLine % 2 === 1;

/** Hash string sederhana, untuk seed variasi per lagu. */
export function hashString(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return hash;
}
