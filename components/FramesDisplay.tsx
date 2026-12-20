"use client";

import { MEASURE_PX, useFitText } from "@/hooks/useFitText";

type Props = {
  text: string | null;
  wordKey: number;
  dimmed: boolean;
};

const MAX_WIDTH_RATIO = 0.5;
const MAX_HEIGHT_RATIO = 0.26;

/** Gaya frames: kata di dalam bingkai bertumpuk yang berdenyut seperti terowongan tiap kata baru. */
export default function FramesDisplay({ text, wordKey, dimmed }: Props) {
  const { measureRef, fontSize } = useFitText(text, MAX_WIDTH_RATIO, MAX_HEIGHT_RATIO);
  const frame = "border-2 border-[color:var(--line)] opacity-70";

  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <span
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute whitespace-nowrap font-display leading-none"
        style={{ fontSize: MEASURE_PX }}
      >
        {text}
      </span>

      {/* garis horizontal penuh di atas dan bawah */}
      <div className={`absolute inset-x-0 top-[9%] border-t-2 ${frame}`} />
      <div className={`absolute inset-x-0 bottom-[9%] border-t-2 ${frame}`} />

      <div key={`outer-${wordKey}`} className={`frame-pulse absolute inset-[20%_9%] rounded-[2.5vmin] ${frame}`} />

      <div
        key={`inner-${wordKey}`}
        className={`frame-pulse frame-delay relative rounded-[1.5vmin] px-[0.55em] py-[0.35em] ${frame}`}
        style={{ fontSize }}
      >
        <span
          className={`word-enter enter-pop block whitespace-nowrap font-display leading-none transition-opacity duration-300 ${
            dimmed ? "opacity-15" : ""
          }`}
        >
          {text ?? " "}
        </span>
      </div>
    </div>
  );
}
