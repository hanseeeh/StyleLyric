import { readJSON, readString, removeKey, writeJSON, writeString } from "./storage";

const CLIENT_ID = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID ?? "";
const REDIRECT_URI = process.env.NEXT_PUBLIC_SPOTIFY_REDIRECT_URI ?? "";
const SCOPES = "user-read-currently-playing user-read-playback-state";

const TOKEN_KEY = "token";
const VERIFIER_KEY = "pkce.verifier";
const STATE_KEY = "pkce.state";

/** Refresh token sedikit sebelum benar-benar expired. */
const EXPIRY_MARGIN_MS = 60_000;
const RETRY_DELAY_MS = 3000;
const DEFAULT_RETRY_AFTER_S = 5;

export class AuthError extends Error {}

export type Track = {
  id: string;
  name: string;
  artists: string[];
  album: string;
  albumArt: string | null;
  durationMs: number;
};

export type Snapshot = {
  track: Track;
  progressMs: number;
  isPlaying: boolean;
  /** performance.now() perkiraan saat progressMs diukur (titik tengah request). */
  fetchedAt: number;
};

export type PollResult =
  | { kind: "playing"; snap: Snapshot }
  | { kind: "idle" }
  | { kind: "unauthorized" }
  | { kind: "error"; status: number };

type StoredToken = { accessToken: string; refreshToken: string; expiresAt: number };
type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number };

type SpotifyTrackItem = {
  id: string | null;
  uri: string;
  name: string;
  duration_ms: number;
  artists: { name: string }[];
  album: { name: string; images: { url: string }[] };
};

type CurrentlyPlaying = {
  is_playing: boolean;
  progress_ms: number | null;
  currently_playing_type: string;
  item: SpotifyTrackItem | null;
};

// ---------- PKCE ----------

export const isConfigured = (): boolean => Boolean(CLIENT_ID && REDIRECT_URI);

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const randomString = (byteLength: number) => base64url(crypto.getRandomValues(new Uint8Array(byteLength)));

async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

export async function login(): Promise<void> {
  const verifier = randomString(64);
  const state = randomString(16);
  writeString(VERIFIER_KEY, verifier);
  writeString(STATE_KEY, state);

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    code_challenge_method: "S256",
    code_challenge: await codeChallenge(verifier),
    scope: SCOPES,
    state,
  });
  window.location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

// ---------- token ----------

const readToken = () => readJSON<StoredToken>(TOKEN_KEY);

function saveToken(json: TokenResponse, previousRefreshToken?: string): StoredToken {
  const token: StoredToken = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? previousRefreshToken ?? "",
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  writeJSON(TOKEN_KEY, token);
  return token;
}

export const isLoggedIn = (): boolean => readToken() !== null;

export function logout(): void {
  removeKey(TOKEN_KEY);
}

async function requestToken(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...body }),
  });
  const json = await res.json().catch(() => ({}));
  if (res.ok) return json as TokenResponse;

  const message = json.error_description ?? json.error ?? `token request gagal (${res.status})`;
  // 400/401 = kode/refresh token tidak valid. Status lain dianggap gangguan sementara.
  throw res.status === 400 || res.status === 401 ? new AuthError(message) : new Error(message);
}

export async function exchangeCode(code: string, state: string | null): Promise<void> {
  const verifier = readString(VERIFIER_KEY);
  const expectedState = readString(STATE_KEY);
  if (!verifier || !expectedState || state !== expectedState) {
    throw new AuthError("State PKCE tidak cocok, coba login ulang");
  }

  const json = await requestToken({
    grant_type: "authorization_code",
    code,
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier,
  });
  removeKey(VERIFIER_KEY);
  removeKey(STATE_KEY);
  saveToken(json);
}

let pendingRefresh: Promise<StoredToken> | null = null;

/** Satu refresh dipakai bersama kalau ada beberapa request yang butuh token baru. */
function refreshToken(): Promise<StoredToken> {
  pendingRefresh ??= (async () => {
    const current = readToken();
    if (!current?.refreshToken) throw new AuthError("Belum login");
    try {
      const json = await requestToken({ grant_type: "refresh_token", refresh_token: current.refreshToken });
      return saveToken(json, current.refreshToken);
    } catch (e) {
      if (e instanceof AuthError) logout();
      throw e;
    }
  })().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

async function validAccessToken(): Promise<string> {
  const token = readToken();
  if (!token) throw new AuthError("Belum login");
  if (Date.now() > token.expiresAt - EXPIRY_MARGIN_MS) return (await refreshToken()).accessToken;
  return token.accessToken;
}

export async function spotifyFetch(path: string): Promise<Response> {
  const send = (token: string) =>
    fetch(`https://api.spotify.com/v1${path}`, { headers: { Authorization: `Bearer ${token}` } });

  const res = await send(await validAccessToken());
  return res.status === 401 ? send((await refreshToken()).accessToken) : res;
}

// ---------- playback ----------

function toTrack(item: SpotifyTrackItem): Track {
  return {
    id: item.id ?? item.uri, // file lokal tidak punya id
    name: item.name,
    artists: item.artists.map((a) => a.name),
    album: item.album?.name ?? "",
    albumArt: item.album?.images?.[0]?.url ?? null,
    durationMs: item.duration_ms,
  };
}

function retryAfterMs(res: Response): number {
  const seconds = Number(res.headers.get("Retry-After"));
  return (Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_RETRY_AFTER_S) * 1000;
}

async function readPlayback(): Promise<{ result: PollResult | null; nextDelayMs?: number }> {
  const sentAt = performance.now();
  const res = await spotifyFetch("/me/player/currently-playing");
  const receivedAt = performance.now();

  if (res.status === 204) return { result: { kind: "idle" } };
  if (res.status === 429) return { result: null, nextDelayMs: retryAfterMs(res) };
  if (!res.ok) return { result: { kind: "error", status: res.status }, nextDelayMs: RETRY_DELAY_MS };

  const body = (await res.json()) as CurrentlyPlaying;
  if (!body.item || body.currently_playing_type !== "track") return { result: { kind: "idle" } };

  return {
    result: {
      kind: "playing",
      snap: {
        track: toTrack(body.item),
        progressMs: body.progress_ms ?? 0,
        isPlaying: body.is_playing,
        fetchedAt: (sentAt + receivedAt) / 2,
      },
    },
  };
}

/** Polling currently-playing. Mengembalikan fungsi untuk berhenti. */
export function startPolling(onResult: (result: PollResult) => void, intervalMs = 1000): () => void {
  let stopped = false;
  let timer: number | undefined;

  const tick = async () => {
    let delay = intervalMs;
    try {
      const { result, nextDelayMs } = await readPlayback();
      if (stopped) return;
      if (result) onResult(result);
      delay = nextDelayMs ?? intervalMs;
    } catch (e) {
      if (stopped) return;
      if (e instanceof AuthError) return onResult({ kind: "unauthorized" });
      onResult({ kind: "error", status: 0 });
      delay = RETRY_DELAY_MS;
    }
    timer = window.setTimeout(tick, delay);
  };

  tick();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}
