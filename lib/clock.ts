import type { Snapshot } from "./spotify";

/** Posisi lagu yang bisa diinterpolasi di antara dua polling. */
export type Clock = { progressMs: number; fetchedAt: number; isPlaying: boolean };

/** Selisih lebih dari ini dianggap seek/skip, langsung sinkron ulang. */
const SEEK_THRESHOLD_MS = 1500;
/** Porsi drift kecil yang dikoreksi per polling, supaya kata tidak lompat-lompat. */
const DRIFT_BLEND = 0.25;

export const clockAt = (clock: Clock, now: number): number =>
  clock.isPlaying ? clock.progressMs + (now - clock.fetchedAt) : clock.progressMs;

export function reconcile(prev: Clock | null, snap: Snapshot): Clock {
  const fresh: Clock = { progressMs: snap.progressMs, fetchedAt: snap.fetchedAt, isPlaying: snap.isPlaying };
  if (!prev || !prev.isPlaying || !snap.isPlaying) return fresh;

  const predicted = clockAt(prev, snap.fetchedAt);
  const drift = snap.progressMs - predicted;
  if (Math.abs(drift) > SEEK_THRESHOLD_MS) return fresh;

  return { progressMs: predicted + drift * DRIFT_BLEND, fetchedAt: snap.fetchedAt, isPlaying: true };
}
