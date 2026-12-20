"use client";

import type { CSSProperties } from "react";

export type VisualMode = "bars" | "rings" | "marquee" | "orbit" | "stripes" | "grid";
export const VISUAL_MODES: VisualMode[] = ["bars", "rings", "marquee", "orbit", "stripes", "grid"];

type Props = { mode: VisualMode; title: string; artist: string };

const BAR_COUNT = 32;
const RING_COUNT = 5;
const ORBIT_COUNT = 12;
const GRID_COLUMNS = 8;
const GRID_ROWS = 5;

const fg = "var(--fg)";
const accent = "var(--accent)";

/** Nilai semu-acak tapi stabil per index, supaya tiap bar bergerak beda tanpa Math.random. */
const spread = (i: number, prime: number, mod: number) => ((i * prime) % mod) / mod;

function Bars() {
  return (
    <div className="flex h-[60vh] w-[88vw] items-center justify-between gap-[0.5vw]">
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span
          key={i}
          className="eq-bar h-full flex-1 rounded-full"
          style={
            {
              background: i % 3 === 0 ? accent : fg,
              "--duration": `${0.45 + spread(i, 37, 11) * 0.8}s`,
              "--delay": `${-spread(i, 53, 17) * 1.7}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function Rings() {
  return (
    <div className="relative flex h-[80vmin] w-[80vmin] items-center justify-center">
      {Array.from({ length: RING_COUNT }, (_, i) => (
        <span
          key={i}
          className="ripple absolute inset-0 rounded-full border-[0.8vmin]"
          style={{ borderColor: fg, animationDelay: `${i * 0.64}s` }}
        />
      ))}
      <span className="breathe h-[18vmin] w-[18vmin] rounded-full" style={{ background: accent }} />
    </div>
  );
}

function Orbit() {
  return (
    <div className="spin-slow relative h-[70vmin] w-[70vmin]">
      {Array.from({ length: ORBIT_COUNT }, (_, i) => {
        const angle = (360 / ORBIT_COUNT) * i;
        const size = 2 + spread(i, 7, 5) * 5;
        return (
          <span
            key={i}
            className="absolute left-1/2 top-1/2"
            style={{ transform: `rotate(${angle}deg) translateY(-32vmin)` }}
          >
            <span
              className="breathe block -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                width: `${size}vmin`,
                height: `${size}vmin`,
                background: i % 3 === 0 ? accent : fg,
                animationDelay: `${-spread(i, 11, 7) * 3}s`,
              }}
            />
          </span>
        );
      })}
    </div>
  );
}

function MarqueeRow({ text, outline, reverse }: { text: string; outline: boolean; reverse: boolean }) {
  return (
    <div
      className="marquee flex w-max whitespace-nowrap"
      style={{ animationDirection: reverse ? "reverse" : "normal", animationDuration: reverse ? "28s" : "22s" }}
    >
      {[0, 1].map((copy) => (
        <span
          key={copy}
          className={`font-display text-[20vh] uppercase leading-none ${outline ? "text-outline" : ""}`}
        >
          {`${text} • `.repeat(3)}
        </span>
      ))}
    </div>
  );
}

function Marquee({ title, artist }: { title: string; artist: string }) {
  return (
    <div className="flex w-full -rotate-6 scale-125 flex-col gap-[4vh]">
      <MarqueeRow text={title} outline reverse={false} />
      <MarqueeRow text={artist} outline={false} reverse />
      <MarqueeRow text={title} outline reverse={false} />
    </div>
  );
}

function Stripes() {
  return (
    <div
      className="stripes absolute inset-[-20%] -rotate-12"
      style={{
        backgroundImage: `repeating-linear-gradient(90deg, ${fg} 0 6vmin, transparent 6vmin 12vmin, ${accent} 12vmin 15vmin, transparent 15vmin 21vmin)`,
      }}
    />
  );
}

function Grid() {
  return (
    <div
      className="grid h-[70vh] w-[88vw] place-items-center"
      style={{ gridTemplateColumns: `repeat(${GRID_COLUMNS}, 1fr)` }}
    >
      {Array.from({ length: GRID_COLUMNS * GRID_ROWS }, (_, i) => {
        const col = i % GRID_COLUMNS;
        const row = Math.floor(i / GRID_COLUMNS);
        return (
          <span
            key={i}
            className="grid-dot block h-[6vmin] w-[6vmin]"
            style={{
              background: (col + row) % 4 === 0 ? accent : fg,
              // Gelombang diagonal: tiap titik telat sedikit dari tetangganya
              animationDelay: `${(col + row) * 0.12}s`,
            }}
          />
        );
      })}
    </div>
  );
}

/** Satu tema visual untuk bagian tanpa lirik. Pergantian tema diatur InstrumentalStage. */
export default function InstrumentalVisual({ mode, title, artist }: Props) {
  return (
    <div key={mode} className="fade-in absolute inset-0 flex items-center justify-center overflow-hidden">
      {mode === "bars" && <Bars />}
      {mode === "rings" && <Rings />}
      {mode === "orbit" && <Orbit />}
      {mode === "marquee" && <Marquee title={title} artist={artist} />}
      {mode === "stripes" && <Stripes />}
      {mode === "grid" && <Grid />}
    </div>
  );
}
