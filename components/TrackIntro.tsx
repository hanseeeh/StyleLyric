"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Combo } from "@/lib/color";
import type { Track } from "@/lib/spotify";

type Props = {
  track: Track;
  combo: Combo;
  /** Posisi lagu sekarang (ms), null kalau belum diketahui. */
  getPos: () => number | null;
  /** Mulai kata pertama (ms), null kalau lirik belum siap atau tidak ada. */
  firstWordMs: number | null;
};

/** Kartu judul tampil minimal segini, supaya sempat terbaca. */
const MIN_MS = 1800;
/** Paling lama segini, walaupun liriknya baru mulai jauh setelahnya. */
const MAX_MS = 4500;
/** Kartu sudah mulai keluar sebelum kata pertama dinyanyikan. */
const LEAD_MS = 500;
const EXIT_MS = 650;
const CHECK_MS = 100;

type Phase = "in" | "out" | "done";

/**
 * Kartu judul di awal tiap lagu: masuk dengan wipe, lalu keluar sebelum lirik pertama.
 * Dipasang dengan key track.id, jadi tiap ganti lagu kartu baru menutupi tampilan lama.
 */
export default function TrackIntro({ track, combo, getPos, firstWordMs }: Props) {
  const [phase, setPhase] = useState<Phase>("in");
  // Waktu mulai tampil dicatat sekali, supaya tidak ter-reset saat lirik selesai dimuat
  const shownAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== "in") return;
    shownAtRef.current ??= performance.now();
    const shownAt = shownAtRef.current;
    const id = window.setInterval(() => {
      const elapsed = performance.now() - shownAt;
      const pos = getPos();
      const lyricsSoon = firstWordMs !== null && pos !== null && pos >= firstWordMs - LEAD_MS;
      if (elapsed >= MAX_MS || (elapsed >= MIN_MS && lyricsSoon)) setPhase("out");
    }, CHECK_MS);
    return () => window.clearInterval(id);
  }, [phase, getPos, firstWordMs]);

  useEffect(() => {
    if (phase !== "out") return;
    const id = window.setTimeout(() => setPhase("done"), EXIT_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  if (phase === "done") return null;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden ${
        phase === "in" ? "intro-in" : "intro-out"
      }`}
      style={{ background: combo.bg, color: combo.fg, "--exit-ms": `${EXIT_MS}ms` } as CSSProperties}
    >
      <div className="flex flex-col items-center gap-[4vmin] px-[6vw] text-center md:flex-row md:text-left">
        {track.albumArt && (
          <img
            src={track.albumArt}
            alt=""
            className="intro-art h-[34vmin] w-[34vmin] shrink-0 rounded-md object-cover shadow-2xl"
          />
        )}
        <div className="min-w-0">
          <h1 className="intro-line font-display text-[min(9vw,13vh)] leading-[0.95] [overflow-wrap:anywhere]">
            {track.name}
          </h1>
          <p
            className="intro-line mt-[2vmin] text-[min(3.6vw,5vh)] font-semibold"
            style={{ color: combo.accent, animationDelay: "160ms" }}
          >
            {track.artists.join(", ")}
          </p>
        </div>
      </div>
    </div>
  );
}
