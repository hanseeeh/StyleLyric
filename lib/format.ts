/** 83456 -> "1:23" */
export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** 150 -> "+150", -50 -> "-50" */
export const formatSigned = (n: number): string => `${n > 0 ? "+" : ""}${n}`;
