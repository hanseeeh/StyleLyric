"use client";

import { useEffect, useState } from "react";
import ColorStage from "@/components/ColorStage";
import InstrumentalVisual, { VISUAL_MODES } from "@/components/InstrumentalVisual";
import type { Combo } from "@/lib/color";
import { hashString, type Wipe } from "@/lib/scenes";

type Props = {
  seed: number;
  combos: Combo[];
  /** Index combo untuk langkah pertama (warna baris berikutnya, supaya masuk/keluar jeda mulus). */
  firstComboIndex: number;
  title: string;
  artist: string;
  /** Lama satu tema sebelum berganti. */
  stepMs: number;
};

const WIPES: Wipe[] = ["circle", "left", "up", "right", "down"];

/** Modulo yang selalu positif, aman untuk index array. */
const wrap = (n: number, length: number) => ((n % length) + length) % length;

/** Langkah berikutnya: tema dan warna lompat secara acak tapi stabil, tidak pernah sama berturut-turut. */
function advance(seed: number, step: number, modeIndex: number, comboIndex: number, comboCount: number) {
  const roll = hashString(`${seed}:${step}`);
  return {
    step: step + 1,
    modeIndex: (modeIndex + 1 + (roll % (VISUAL_MODES.length - 1))) % VISUAL_MODES.length,
    comboIndex: comboCount > 1 ? wrap(comboIndex + 1 + ((roll >>> 8) % (comboCount - 1)), comboCount) : 0,
  };
}

/** Bagian tanpa lirik: tema visual, warna, dan transisi berganti-ganti selama jeda berlangsung. */
export default function InstrumentalStage({ seed, combos, firstComboIndex, title, artist, stepMs }: Props) {
  const [state, setState] = useState(() => ({
    step: 0,
    modeIndex: seed % VISUAL_MODES.length,
    comboIndex: wrap(firstComboIndex, combos.length),
  }));

  useEffect(() => {
    const id = window.setInterval(
      () => setState((s) => advance(seed, s.step, s.modeIndex, s.comboIndex, combos.length)),
      stepMs,
    );
    return () => window.clearInterval(id);
  }, [seed, stepMs, combos.length]);

  return (
    <ColorStage combo={combos[wrap(state.comboIndex, combos.length)]} wipe={WIPES[state.step % WIPES.length]}>
      <InstrumentalVisual mode={VISUAL_MODES[state.modeIndex]} title={title} artist={artist} />
    </ColorStage>
  );
}
