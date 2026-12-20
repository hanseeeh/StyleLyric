/** 83456 -> "1:23.4" */
export function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, ms) / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((totalSeconds * 10) % 10);
  return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

/** 150 -> "+150", -50 -> "-50" */
export const formatSigned = (n: number): string => `${n > 0 ? "+" : ""}${n}`;
