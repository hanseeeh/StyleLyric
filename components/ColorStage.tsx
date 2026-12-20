"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { textOn, type Combo } from "@/lib/color";
import type { Wipe } from "@/lib/scenes";

type Props = { combo: Combo; wipe: Wipe; children: ReactNode };

/**
 * Latar penuh layar. Saat warna berganti, warna baru masuk dengan animasi wipe di atas warna lama.
 * Warna diteruskan ke anak lewat CSS variable: --bg, --fg, --accent, --line.
 */
export default function ColorStage({ combo, wipe, children }: Props) {
  const [layers, setLayers] = useState({ current: combo.bg, previous: combo.bg, wipe, version: 0 });

  // Simpan warna sebelumnya saat prop berubah (pola derived state dari React docs)
  if (combo.bg !== layers.current) {
    setLayers({ current: combo.bg, previous: layers.current, wipe, version: layers.version + 1 });
  }

  const style = {
    background: layers.previous,
    color: combo.fg,
    "--bg": combo.bg,
    "--fg": combo.fg,
    "--accent": combo.accent,
    "--line": textOn(combo.bg),
  } as CSSProperties;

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
