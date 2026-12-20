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

/** Transisi warna latar antar baris, class `.wipe-<nama>`. */
export type Wipe = "circle" | "left" | "right" | "up" | "down";

/** Gaya satu baris lirik: semua kata di baris itu memakai scene yang sama. */
export type Scene = {
  wipe: Wipe;
  /** Kemiringan kata dalam derajat. */
  tilt: number;
  /** Kata ditampilkan sebagai outline, bukan solid. */
  outline: boolean;
  enter: (word: Word) => Enter;
};

const always = (enter: Enter) => () => enter;
const alternate = (even: Enter, odd: Enter) => (word: Word) => (word.indexInLine % 2 ? odd : even);

const SCENES: Scene[] = [
  { wipe: "circle", tilt: 0, outline: false, enter: always("pop") },
  { wipe: "left", tilt: 0, outline: false, enter: alternate("sweep-left", "sweep-right") },
  { wipe: "up", tilt: -4, outline: false, enter: always("rise") },
  { wipe: "down", tilt: 3, outline: false, enter: always("drop") },
  { wipe: "circle", tilt: 0, outline: true, enter: always("blur") },
  { wipe: "right", tilt: 0, outline: false, enter: alternate("stretch", "squash") },
  { wipe: "up", tilt: 0, outline: false, enter: always("flip") },
  { wipe: "left", tilt: -2, outline: true, enter: alternate("pop", "rise") },
];

/** Koprima dengan jumlah scene, jadi dua baris berurutan tidak pernah dapat scene yang sama. */
const SCENE_STEP = 3;
/** Kata penutup baris yang cukup panjang dapat penekanan "slam". */
const EMPHASIS_MIN_LENGTH = 4;

export function sceneForLine(seed: number, lineIndex: number): Scene {
  return SCENES[(seed + lineIndex * SCENE_STEP) % SCENES.length];
}

export function enterFor(scene: Scene, word: Word): Enter {
  return word.isLineEnd && word.text.length >= EMPHASIS_MIN_LENGTH ? "slam" : scene.enter(word);
}

/** Hash string sederhana, untuk seed variasi per lagu. */
export function hashString(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return hash;
}
