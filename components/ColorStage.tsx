"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import type { Wipe } from "@/lib/scenes";

type Props = { bg: string; fg: string; wipe: Wipe; children: ReactNode };

/** Latar penuh layar. Saat warna berganti, warna baru masuk dengan animasi wipe di atas warna lama. */
export default function ColorStage({ bg, fg, wipe, children }: Props) {
  const [layers, setLayers] = useState({ current: bg, previous: bg, wipe, version: 0 });

  // Simpan warna sebelumnya saat prop berubah (pola derived state dari React docs)
  if (bg !== layers.current) {
    setLayers({ current: bg, previous: layers.current, wipe, version: layers.version + 1 });
  }

  const style = { background: layers.previous, color: fg, "--fg": fg } as CSSProperties;

  return (
    <div className="fixed inset-0 overflow-hidden" style={style}>
      <div
        key={layers.version}
        className={`bg-wipe wipe-${layers.wipe} absolute inset-0`}
        style={{ background: layers.current }}
      />
      <div className="relative h-full w-full">{children}</div>
    </div>
  );
}
