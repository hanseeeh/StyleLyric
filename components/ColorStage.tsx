'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { textOn, type Combo } from '@/lib/color';
import type { Wipe } from '@/lib/scenes';

type Props = { combo: Combo; wipe: Wipe; children: ReactNode };

export default function ColorStage({ combo, wipe, children }: Props) {
  const [layers, setLayers] = useState({ current: combo.bg, previous: combo.bg, wipe, version: 0 });

  if (combo.bg !== layers.current) {
    setLayers({ current: combo.bg, previous: layers.current, wipe, version: layers.version + 1 });
  }

  const style = {
    background: layers.previous,
    color: combo.fg,
    '--bg': combo.bg,
    '--fg': combo.fg,
    '--accent': combo.accent,
    '--line': textOn(combo.bg),
  } as CSSProperties;

  return (
    <div className='fixed inset-0 overflow-hidden' style={style}>
      <div
        key={layers.version}
        className={`bg-wipe wipe-${layers.wipe} absolute inset-0`}
        style={{ background: layers.current }}
      />
      <div className='relative h-full w-full'>{children}</div>
    </div>
  );
}
