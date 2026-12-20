"use client";

import type { ReactNode, RefObject } from "react";
import { formatSigned, formatTime } from "@/lib/format";
import type { Track } from "@/lib/spotify";

type Props = {
  visible: boolean;
  track: Track | null;
  timeRef: RefObject<HTMLSpanElement | null>;
  offset: number;
  mode: string;
  colorMode: "album" | "preset";
  recording: boolean;
  recordProgress: string;
  onOffset: (deltaMs: number) => void;
  onFullscreen: () => void;
  onLogout: () => void;
};

const SHORTCUTS = [
  "F fullscreen",
  "[ ] offset",
  "R rekam tap",
  "Space tandai kata",
  "Backspace undo",
  "X hapus rekaman",
  "Esc keluar rekam",
  "C ganti warna",
  "double-click fullscreen",
].join(" · ");

function PillButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full bg-white/15 px-3 py-1.5 font-medium backdrop-blur transition hover:bg-white/25"
    >
      {children}
    </button>
  );
}

function RecordBadge({ progress }: { progress: string }) {
  return (
    <div className="fixed left-5 top-5 flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">
      <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
      REC {progress}
    </div>
  );
}

export default function Controls(props: Props) {
  const { visible, track, timeRef, offset, mode, colorMode, recording, recordProgress } = props;

  return (
    <>
      {recording && <RecordBadge progress={recordProgress} />}

      <div
        onDoubleClick={(e) => e.stopPropagation()}
        className={`fixed inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 bg-linear-to-t from-black/75 to-transparent px-6 pb-5 pt-16 text-white transition-opacity duration-300 ${
          visible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {track ? `${track.name} — ${track.artists.join(", ")}` : "—"}
          </p>
          <p className="text-xs tabular-nums text-white/70">
            <span ref={timeRef}>0:00.0</span>
            {track && ` / ${formatTime(track.durationMs)}`} · offset {formatSigned(offset)} ms · {mode} · warna{" "}
            {colorMode === "album" ? "cover" : "preset"}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <PillButton onClick={() => props.onOffset(-50)}>[ −50</PillButton>
          <PillButton onClick={() => props.onOffset(50)}>+50 ]</PillButton>
          <PillButton onClick={props.onFullscreen}>Layar penuh</PillButton>
          <PillButton onClick={props.onLogout}>Logout</PillButton>
        </div>

        <p className="w-full text-[11px] text-white/50">{SHORTCUTS}</p>
      </div>
    </>
  );
}
