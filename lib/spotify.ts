const CLIENT_ID = process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID ?? "";
const REDIRECT_URI = process.env.NEXT_PUBLIC_SPOTIFY_REDIRECT_URI ?? "";
const SCOPES = "user-read-currently-playing user-read-playback-state";

const TOKEN_KEY = "stylelyric.token";
const VERIFIER_KEY = "stylelyric.pkce.verifier";
const STATE_KEY = "stylelyric.pkce.state";

type StoredToken = { accessToken: string; refreshToken: string; expiresAt: number };
type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number };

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
  /** performance.now() perkiraan saat progressMs diukur (titik tengah request) */
  fetchedAt: number;
};

export type PollResult =
  | { kind: "playing"; snap: Snapshot }
  | { kind: "idle" }
  | { kind: "unauthorized" }
  | { kind: "error"; status: number };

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

export const isConfigured = () => Boolean(CLIENT_ID && REDIRECT_URI);

function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const randomString = (len: number) => base64url(crypto.getRandomValues(new Uint8Array(len)));

function readToken(): StoredToken | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as StoredToken) : null;
  } catch {
    return null;
  }
}

function writeToken(json: TokenResponse, prevRefresh?: string): StoredToken {
  const t: StoredToken = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? prevRefresh ?? "",
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  localStorage.setItem(TOKEN_KEY, JSON.stringify(t));
  return t;
}

export const isLoggedIn = () => readToken() !== null;

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function login() {
  const verifier = randomString(64);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = base64url(new Uint8Array(digest));
  const state = randomString(16);
  localStorage.setItem(VERIFIER_KEY, verifier);
  localStorage.setItem(STATE_KEY, state);

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: REDIRECT_URI,
    code_challenge_method: "S256",
    code_challenge: challenge,
    scope: SCOPES,
    state,
  });
  window.location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json.error_description ?? json.error ?? `token request gagal (${res.status})`;
    // 400/401 = token/kode tidak valid. Selain itu anggap error sementara.
    throw res.status === 400 || res.status === 401 ? new AuthError(msg) : new Error(msg);
  }
  return json as TokenResponse;
}

export async function exchangeCode(code: string, state: string | null) {
  const expected = localStorage.getItem(STATE_KEY);
  const verifier = localStorage.getItem(VERIFIER_KEY);
  if (!verifier || !expected || state !== expected) {
    throw new AuthError("State PKCE tidak cocok, coba login ulang");
  }
  const json = await tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier,
  });
  localStorage.removeItem(VERIFIER_KEY);
  localStorage.removeItem(STATE_KEY);
  writeToken(json);
}

let refreshing: Promise<StoredToken> | null = null;

function refresh(): Promise<StoredToken> {
  if (!refreshing) {
    refreshing = (async () => {
      const cur = readToken();
      if (!cur?.refreshToken) throw new AuthError("Belum login");
      try {
        const json = await tokenRequest({ grant_type: "refresh_token", refresh_token: cur.refreshToken });
        return writeToken(json, cur.refreshToken);
      } catch (e) {
        if (e instanceof AuthError) logout();
        throw e;
      }
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function accessToken(): Promise<string> {
  const t = readToken();
  if (!t) throw new AuthError("Belum login");
  if (Date.now() > t.expiresAt - 60_000) return (await refresh()).accessToken;
  return t.accessToken;
}

export async function spotifyFetch(path: string): Promise<Response> {
  const go = (token: string) =>
    fetch(`https://api.spotify.com/v1${path}`, { headers: { Authorization: `Bearer ${token}` } });
  let res = await go(await accessToken());
  if (res.status === 401) res = await go((await refresh()).accessToken);
  return res;
}

function toTrack(item: SpotifyTrackItem): Track {
  return {
    id: item.id ?? item.uri,
    name: item.name,
    artists: item.artists.map((a) => a.name),
    album: item.album?.name ?? "",
    albumArt: item.album?.images?.[0]?.url ?? null,
    durationMs: item.duration_ms,
  };
}

/** Polling currently-playing. Return fungsi stop. */
export function startPolling(onResult: (r: PollResult) => void, intervalMs = 1000): () => void {
  let stopped = false;
  let timer: number | undefined;

  const tick = async () => {
    if (stopped) return;
    let delay = intervalMs;
    try {
      const t0 = performance.now();
      const res = await spotifyFetch("/me/player/currently-playing");
      const t1 = performance.now();

      if (res.status === 204) {
        onResult({ kind: "idle" });
      } else if (res.status === 429) {
        const retry = Number(res.headers.get("Retry-After"));
        delay = (Number.isFinite(retry) && retry > 0 ? retry : 5) * 1000;
      } else if (res.ok) {
        const j = (await res.json()) as CurrentlyPlaying;
        if (!j.item || j.currently_playing_type !== "track") {
          onResult({ kind: "idle" });
        } else {
          onResult({
            kind: "playing",
            snap: {
              track: toTrack(j.item),
              progressMs: j.progress_ms ?? 0,
              isPlaying: j.is_playing,
              fetchedAt: (t0 + t1) / 2,
            },
          });
        }
      } else {
        onResult({ kind: "error", status: res.status });
        delay = 3000;
      }
    } catch (e) {
      if (e instanceof AuthError) {
        onResult({ kind: "unauthorized" });
        return;
      }
      onResult({ kind: "error", status: 0 });
      delay = 3000;
    }
    if (!stopped) timer = window.setTimeout(tick, delay);
  };

  tick();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}
