'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Combo } from '@/lib/color';
import type { Track } from '@/lib/spotify';

type Props = {
  track: Track;
  combo: Combo;

  getPos: () => number | null;

  firstWordMs: number | null;
};

const MIN_MS = 1800;

const MAX_MS = 4500;

const LEAD_MS = 500;
const EXIT_MS = 650;
const CHECK_MS = 100;

type Phase = 'in' | 'out' | 'done';

export default function TrackIntro({ track, combo, getPos, firstWordMs }: Props) {
  const [phase, setPhase] = useState<Phase>('in');

  const shownAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== 'in') return;
    shownAtRef.current ??= performance.now();
    const shownAt = shownAtRef.current;
    const id = window.setInterval(() => {
      const elapsed = performance.now() - shownAt;
      const pos = getPos();
      const lyricsSoon = firstWordMs !== null && pos !== null && pos >= firstWordMs - LEAD_MS;
      if (elapsed >= MAX_MS || (elapsed >= MIN_MS && lyricsSoon)) setPhase('out');
    }, CHECK_MS);
    return () => window.clearInterval(id);
  }, [phase, getPos, firstWordMs]);

  useEffect(() => {
    if (phase !== 'out') return;
    const id = window.setTimeout(() => setPhase('done'), EXIT_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden ${
        phase === 'in' ? 'intro-in' : 'intro-out'
      }`}
      style={{ background: combo.bg, color: combo.fg, '--exit-ms': `${EXIT_MS}ms` } as CSSProperties}
    >
      <div className='px-[6vw] text-center'>
        <h1 className='intro-line font-display text-[min(11vw,16vh)] leading-[0.95] [overflow-wrap:anywhere]'>
          {track.name}
        </h1>
        <p
          className='intro-line mt-[2vmin] text-[min(3.6vw,5vh)] font-semibold'
          style={{ color: combo.accent, animationDelay: '160ms' }}
        >
          {track.artists.join(', ')}
        </p>
      </div>
    </div>
  );
}
