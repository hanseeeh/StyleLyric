"use client";

import type { ReactNode } from "react";
import { formatSigned } from "@/lib/format";

type Props = {
  offset: number;
  lyricMode: string;
  colorLabel: string;
  styleLabel: string;
  onOffset: (deltaMs: number) => void;
  onCycleStyle: () => void;
  onCycleColor: () => void;
  onFullscreen: () => void;
  onLogout: () => void;
  onClose: () => void;
};

const SHORTCUTS: [string, string][] = [
  ["H / ?", "buka-tutup panel ini"],
  ["S", "ganti gaya tampilan"],
  ["C", "ganti mode warna"],
  ["[ ]", "geser offset 50 ms"],
  ["F", "fullscreen"],
  ["R", "mode rekam tap"],
  ["Space", "play / pause (saat rekam: tandai kata)"],
  ["N / P", "lagu berikutnya / sebelumnya"],
  ["Backspace", "undo tap"],
  ["X", "hapus rekaman lagu ini"],
  ["Esc", "keluar rekam / tutup panel"],
];

function Button({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full bg-white/15 px-4 py-2 text-sm font-medium transition hover:bg-white/25"
    >
      {children}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-6 text-sm">
      <span className="text-white/60">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

/** Panel pengaturan dan daftar shortcut. Dibuka dengan H, ? atau tekan lama di layar. */
export default function HelpPanel(props: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6 font-sans text-white backdrop-blur-sm"
      onClick={props.onClose}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-lg space-y-5 rounded-2xl bg-neutral-900/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-2">
          <Row label="Gaya" value={props.styleLabel} />
          <Row label="Warna" value={props.colorLabel} />
          <Row label="Offset" value={`${formatSigned(props.offset)} ms`} />
          <Row label="Lirik" value={props.lyricMode} />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => props.onOffset(-50)}>Offset −50</Button>
          <Button onClick={() => props.onOffset(50)}>Offset +50</Button>
          <Button onClick={props.onCycleStyle}>Ganti gaya</Button>
          <Button onClick={props.onCycleColor}>Ganti warna</Button>
          <Button onClick={props.onFullscreen}>Layar penuh</Button>
          <Button onClick={props.onLogout}>Logout</Button>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs text-white/70">
          {SHORTCUTS.map(([key, desc]) => (
            <div key={key} className="contents">
              <dt className="font-mono text-white">{key}</dt>
              <dd>{desc}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
