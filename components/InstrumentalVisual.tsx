"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useCountdown } from "@/hooks/useCountdown";

type Mode = "bars" | "rings" | "marquee" | "countdown" | "orbit";

type Props = {
  /** Menentukan visual mana yang dipakai. */
  seed: number;
  title: string;
  artist: string;
  /** Waktu lirik berikutnya (ms), null kalau tidak ada lirik lagi. */
  nextStart: number | null;
  getPos: () => number | null;
  /** Kalau diisi, visual berganti tiap sekian ms (untuk lagu full instrumental). */
  cycleMs?: number;
};

const BAR_COUNT = 32;
const RING_COUNT = 5;
const ORBIT_COUNT = 12;
const COUNTDOWN_VISIBLE_S = 10;

const WITH_LYRICS_AHEAD: Mode[] = ["bars", "rings", "marquee", "orbit", "countdown"];
const NO_LYRICS_AHEAD: Mode[] = ["bars", "rings", "marquee", "orbit"];

const fg = "var(--fg)";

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
              background: fg,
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
      <span className="breathe h-[18vmin] w-[18vmin] rounded-full" style={{ background: fg }} />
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
                background: fg,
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

function BigCountdown({ seconds }: { seconds: number }) {
  return (
    <span key={seconds} className="word-enter enter-slam font-display text-[55vh] leading-none tabular-nums">
      {seconds}
    </span>
  );
}

function pickMode(seed: number, hasLyricsAhead: boolean): Mode {
  const modes = hasLyricsAhead ? WITH_LYRICS_AHEAD : NO_LYRICS_AHEAD;
  return modes[seed % modes.length];
}

/** Visual untuk bagian tanpa lirik: jeda instrumental panjang, intro/outro, atau lagu instrumental. */
export default function InstrumentalVisual({ seed, title, artist, nextStart, getPos, cycleMs }: Props) {
  const [cycle, setCycle] = useState(0);
  const seconds = useCountdown(nextStart, getPos);

  useEffect(() => {
    if (!cycleMs) return;
    const id = window.setInterval(() => setCycle((c) => c + 1), cycleMs);
    return () => window.clearInterval(id);
  }, [cycleMs]);

  // Menjelang lirik masuk, semua mode berubah jadi hitung mundur besar
  const nearLyrics = seconds != null && seconds <= 3;
  const mode = nearLyrics ? "countdown" : pickMode(seed + cycle, nextStart != null);
  const label =
    seconds == null ? "instrumental" : seconds > COUNTDOWN_VISIBLE_S ? "instrumental" : `lirik dalam ${seconds}`;

  return (
    <div key={mode} className="fade-in absolute inset-0 flex items-center justify-center overflow-hidden">
      {mode === "bars" && <Bars />}
      {mode === "rings" && <Rings />}
      {mode === "orbit" && <Orbit />}
      {mode === "marquee" && <Marquee title={title} artist={artist} />}
      {mode === "countdown" && seconds != null && <BigCountdown seconds={seconds} />}

      {mode !== "countdown" && (
        <p className="absolute top-10 left-1/2 -translate-x-1/2 text-sm uppercase tracking-[0.4em] opacity-70">
          {label}
        </p>
      )}
    </div>
  );
}
