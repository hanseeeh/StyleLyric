"use client";

import { MEASURE_PX, useFitText } from "@/hooks/useFitText";
import type { Enter, Place, TextStyle } from "@/lib/scenes";

type Props = {
  text: string | null;
  /** Ganti key = animasi masuk diputar ulang. */
  wordKey: number;
  enter: Enter;
  tilt: number;
  textStyle: TextStyle;
  place: Place;
  /** Kata penekanan (akhir baris) tampil dengan warna aksen. */
  emphasis: boolean;
  /** Kata redup saat jeda pendek. */
  dimmed?: boolean;
  /** Mode rekam: kata berikutnya yang harus di-tap. */
  hint?: string | null;
};

const MAX_HEIGHT_RATIO = 0.6;
const CENTER_WIDTH_RATIO = 0.9;
const CORNER_WIDTH_RATIO = 0.84;
const DIMMED_OPACITY = 0.15;

const PLACE_CLASS: Record<Place, string> = {
  center: "items-center justify-center",
  "top-left": "items-start justify-start",
  "top-right": "items-start justify-end",
  "bottom-left": "items-end justify-start",
  "bottom-right": "items-end justify-end",
};

const TEXT_STYLE_CLASS: Record<TextStyle, string> = {
  solid: "",
  accent: "text-accent",
  outline: "text-outline",
  shadow: "text-shadow-pop",
};

function textStyleClass(style: TextStyle, emphasis: boolean): string {
  if (!emphasis) return TEXT_STYLE_CLASS[style];
  return style === "outline" ? "text-outline text-outline-accent" : "text-accent";
}

/** Gaya poster: satu kata raksasa per layar. */
export default function PosterDisplay(props: Props) {
  const { text, wordKey, enter, tilt, textStyle, place, emphasis, dimmed, hint } = props;
  const maxWidth = place === "center" ? CENTER_WIDTH_RATIO : CORNER_WIDTH_RATIO;
  const { measureRef, fontSize } = useFitText(text, maxWidth, MAX_HEIGHT_RATIO);

  const textClass = `whitespace-nowrap font-display uppercase leading-none ${textStyleClass(textStyle, emphasis)}`;

  return (
    <div className={`absolute inset-0 flex p-[6vmin] ${PLACE_CLASS[place]}`}>
      <span
        ref={measureRef}
        aria-hidden
        className={`pointer-events-none invisible absolute ${textClass}`}
        style={{ fontSize: MEASURE_PX }}
      >
        {text}
      </span>

      {text && (
        <div
          className="transition-opacity duration-300"
          style={{ rotate: `${tilt}deg`, opacity: dimmed ? DIMMED_OPACITY : 1 }}
        >
          <span key={wordKey} className={`word-enter enter-${enter} block ${textClass}`} style={{ fontSize }}>
            {text}
          </span>
        </div>
      )}

      {hint && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-4 py-1.5 font-sans text-sm text-white">
          berikutnya: <span className="font-semibold">{hint}</span>
        </div>
      )}
    </div>
  );
}
