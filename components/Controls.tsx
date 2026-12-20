"use client";

import type { RefObject } from "react";
import { formatTime } from "@/lib/format";
import type { Track } from "@/lib/spotify";

type Props = {
  visible: boolean;
  track: Track | null;
  /** Diisi langsung dari loop animasi, supaya tidak render ulang tiap frame. */
  timeRef: RefObject<HTMLSpanElement | null>;
  recording: boolean;
  recordProgress: string;
};

/** Bar bawah minimal: judul lagu dan durasi. Pengaturan lain ada di panel bantuan (H). */
export default function Controls({ visible, track, timeRef, recording, recordProgress }: Props) {
  return (
    <>
      {recording && (
        <div className="fixed left-5 top-5 flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">
          <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
          REC {recordProgress}
        </div>
      )}

      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-linear-to-t from-black/70 to-transparent px-6 pb-5 pt-14 text-white transition-opacity duration-300 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      >
        <p className="truncate text-sm font-semibold">{track?.name ?? "—"}</p>
        <p className="shrink-0 text-sm tabular-nums text-white/80">
          <span ref={timeRef}>0:00</span>
          {track && ` / ${formatTime(track.durationMs)}`}
        </p>
      </div>
    </>
  );
}
