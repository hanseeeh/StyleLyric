"use client";

import { useEffect, useState, type RefObject } from "react";
import { formatTime } from "@/lib/format";
import type { PlayerCommand, Track } from "@/lib/spotify";

type Props = {
  visible: boolean;
  track: Track | null;
  /** Diisi langsung dari loop animasi, supaya tidak render ulang tiap frame. */
  timeRef: RefObject<HTMLSpanElement | null>;
  recording: boolean;
  recordProgress: string;
  onFullscreen: () => void;
  isPlaying: boolean;
  onCommand: (cmd: PlayerCommand) => void;
  onTogglePlay: () => void;
};

const ICONS = {
  previous: "M6 5v14M19 5 9 12l10 7V5Z",
  next: "M18 5v14M5 5l10 7-10 7V5Z",
  play: "M7 4.5v15L19.5 12 7 4.5Z",
  pause: "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z",
};

function PlayerButton({ icon, label, onClick, big }: { icon: keyof typeof ICONS; label: string; onClick: () => void; big?: boolean }) {
  return (
    <button
      onClick={onClick}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={label}
      className={`shrink-0 rounded-full transition hover:bg-white/15 active:scale-90 ${big ? "bg-white p-2.5 text-black hover:bg-white/85" : "p-2"}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" aria-hidden>
        <path d={ICONS[icon]} />
      </svg>
    </button>
  );
}

function useIsFullscreen(): boolean {
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  return fullscreen;
}

function FullscreenIcon({ exit }: { exit: boolean }) {
  // Panah keluar ke sudut = masuk fullscreen, panah ke dalam = keluar
  const path = exit
    ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
    : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5";
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={path} />
    </svg>
  );
}

/** Bar bawah minimal: judul, durasi, dan tombol fullscreen. Pengaturan lain ada di panel bantuan (H). */
export default function Controls(props: Props) {
  const { visible, track, timeRef, recording, recordProgress, onFullscreen, isPlaying, onCommand, onTogglePlay } = props;
  const fullscreen = useIsFullscreen();

  return (
    <>
      {recording && (
        <div className="fixed left-5 top-5 flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">
          <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
          REC {recordProgress}
        </div>
      )}

      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 flex items-center gap-4 bg-linear-to-t from-black/70 to-transparent px-6 pb-5 pt-14 text-white transition-opacity duration-300 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className={`flex shrink-0 items-center gap-1 ${visible ? "pointer-events-auto" : ""}`}>
          <PlayerButton icon="previous" label="Lagu sebelumnya" onClick={() => onCommand("previous")} />
          <PlayerButton icon={isPlaying ? "pause" : "play"} label={isPlaying ? "Jeda" : "Putar"} onClick={onTogglePlay} big />
          <PlayerButton icon="next" label="Lagu berikutnya" onClick={() => onCommand("next")} />
        </div>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{track?.name ?? "—"}</p>
        <p className="shrink-0 text-sm tabular-nums text-white/80">
          <span ref={timeRef}>0:00</span>
          {track && ` / ${formatTime(track.durationMs)}`}
        </p>
        <button
          onClick={onFullscreen}
          onDoubleClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={fullscreen ? "Keluar layar penuh" : "Layar penuh"}
          className={`-m-2 shrink-0 rounded-full p-2 transition hover:bg-white/15 ${visible ? "pointer-events-auto" : ""}`}
        >
          <FullscreenIcon exit={fullscreen} />
        </button>
      </div>
    </>
  );
}
