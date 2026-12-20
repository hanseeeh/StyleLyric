"use client";

import type { ReactNode, RefObject } from "react";
import type { Track } from "@/lib/spotify";
import { formatTime } from "@/lib/timing";

type Props = {
  visible: boolean;
  track: Track | null;
  timeRef: RefObject<HTMLSpanElement | null>;
  offset: number;
  mode: string;
  colorMode: "album" | "preset";
  recording: boolean;
  recInfo: string;
  onOffset: (delta: number) => void;
  onFullscreen: () => void;
  onLogout: () => void;
};

function Btn({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full bg-white/15 px-3 py-1.5 font-medium backdrop-blur transition hover:bg-white/25"
    >
      {children}
    </button>
  );
}

export default function Controls(p: Props) {
  return (
    <>
      {p.recording && (
        <div className="fixed left-5 top-5 flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">
          <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
          REC {p.recInfo}
        </div>
      )}

      <div
        onDoubleClick={(e) => e.stopPropagation()}
        className={`fixed inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 bg-linear-to-t from-black/75 to-transparent px-6 pb-5 pt-16 text-white transition-opacity duration-300 ${
          p.visible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {p.track ? `${p.track.name} — ${p.track.artists.join(", ")}` : "—"}
          </p>
          <p className="text-xs tabular-nums text-white/70">
            <span ref={p.timeRef}>0:00.0</span>
            {p.track && ` / ${formatTime(p.track.durationMs)}`} · offset {p.offset > 0 ? "+" : ""}
            {p.offset} ms · {p.mode} · warna {p.colorMode === "album" ? "cover" : "preset"}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Btn onClick={() => p.onOffset(-50)}>[ −50</Btn>
          <Btn onClick={() => p.onOffset(50)}>+50 ]</Btn>
          <Btn onClick={p.onFullscreen}>Layar penuh</Btn>
          <Btn onClick={p.onLogout}>Logout</Btn>
        </div>

        <p className="w-full text-[11px] text-white/50">
          F fullscreen · [ ] offset · R rekam tap · Space tandai kata · Backspace undo · X hapus rekaman ·
          Esc keluar rekam · C ganti warna · double-click fullscreen
        </p>
      </div>
    </>
  );
}
