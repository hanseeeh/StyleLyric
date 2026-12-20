/** localStorage dengan prefix app, aman dipanggil saat storage tidak tersedia. */
const PREFIX = "stylelyric.";

export function readString(key: string): string | null {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

export function writeString(key: string, value: string): void {
  localStorage.setItem(PREFIX + key, value);
}

export function removeKey(key: string): void {
  localStorage.removeItem(PREFIX + key);
}

export function readJSON<T>(key: string): T | null {
  const raw = readString(key);
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJSON(key: string, value: unknown): void {
  writeString(key, JSON.stringify(value));
}
