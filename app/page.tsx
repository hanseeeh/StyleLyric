"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Controls from "@/components/Controls";
import IdleScreen from "@/components/IdleScreen";
import WordDisplay from "@/components/WordDisplay";
import { dominantColor, linePalette, PRESET, textOn, type RGB } from "@/lib/color";
import { fetchLyrics, type Lyrics } from "@/lib/lyrics";
import { isConfigured, isLoggedIn, login, logout, startPolling, type Track } from "@/lib/spotify";
import {
  applyTaps,
  buildWords,
  findActive,
  formatTime,
  loadOffset,
  loadTaps,
  saveOffset,
  saveTaps,
  type Taps,
} from "@/lib/timing";

type Clock = { progressMs: number; fetchedAt: number; isPlaying: boolean };

const SEEK_THRESHOLD_MS = 1500;
const DRIFT_BLEND = 0.25;
const GAP_LINGER_MS = 800;
const OFFSET_STEP_MS = 50;
const EMPTY_TAPS: Taps = [];

const clockAt = (c: Clock, now: number) => (c.isPlaying ? c.progressMs + (now - c.fetchedAt) : c.progressMs);

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen().catch(() => {});
}

export default function Home() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [lyrics, setLyrics] = useState<Lyrics | null>(null);
  const [offset, setOffset] = useState(0);
  const [tapState, setTapState] = useState<{ key: string; taps: Taps }>({ key: "", taps: EMPTY_TAPS });
  const [recording, setRecording] = useState(false);
  const [recPointer, setRecPointer] = useState(0);
  const [active, setActive] = useState(-1);
  const [inGap, setInGap] = useState(true);
  const [colorMode, setColorMode] = useState<"album" | "preset">("album");
  const [albumColor, setAlbumColor] = useState<RGB | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [uiVisible, setUiVisible] = useState(true);

  const clockRef = useRef<Clock | null>(null);
  const trackIdRef = useRef<string | null>(null);
  const posRef = useRef(0);
  const offsetRef = useRef(0);
  const timeElRef = useRef<HTMLSpanElement>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1200);
  }, []);

  // ---- polling Spotify + jam interpolasi ----
  useEffect(() => {
    const ok = isLoggedIn();
    setAuthed(ok);
    if (!ok) return;

    return startPolling((r) => {
      if (r.kind === "unauthorized") {
        setAuthed(false);
        return;
      }
      if (r.kind === "error") {
        setStatus(
          r.status === 403
            ? "403: akun ini belum ditambahkan di User Management app Spotify"
            : "Gagal menghubungi Spotify, mencoba lagi…",
        );
        return;
      }
      setStatus(null);
      if (r.kind === "idle") {
        trackIdRef.current = null;
        clockRef.current = null;
        setTrack(null);
        setIsPlaying(false);
        return;
      }

      const s = r.snap;
      const fresh: Clock = { progressMs: s.progressMs, fetchedAt: s.fetchedAt, isPlaying: s.isPlaying };
      const c = clockRef.current;

      if (s.track.id !== trackIdRef.current) {
        trackIdRef.current = s.track.id;
        clockRef.current = fresh;
        setTrack(s.track);
      } else if (!c || !s.isPlaying || c.isPlaying !== s.isPlaying) {
        clockRef.current = fresh;
      } else {
        const predicted = clockAt(c, s.fetchedAt);
        const drift = s.progressMs - predicted;
        // >1,5 s = seek/skip: sinkron langsung. Selain itu koreksi pelan supaya tidak patah-patah.
        clockRef.current =
          Math.abs(drift) > SEEK_THRESHOLD_MS
            ? fresh
            : { progressMs: predicted + drift * DRIFT_BLEND, fetchedAt: s.fetchedAt, isPlaying: true };
      }
      setIsPlaying(s.isPlaying);
    });
  }, []);

  // ---- ganti lagu: lirik, offset, warna ----
  useEffect(() => {
    setLyrics(null);
    setRecording(false);
    setAlbumColor(null);
    if (!track) return;

    const o = loadOffset(track.id);
    offsetRef.current = o;
    setOffset(o);

    const ctrl = new AbortController();
    fetchLyrics(track, ctrl.signal)
      .then((l) => !ctrl.signal.aborted && setLyrics(l))
      .catch(() => !ctrl.signal.aborted && setLyrics({ kind: "error" }));
    if (track.albumArt) {
      dominantColor(track.albumArt)
        .then((c) => !ctrl.signal.aborted && setAlbumColor(c))
        .catch(() => {});
    }
    return () => ctrl.abort();
  }, [track]);

  // ---- kata + rekaman tap ----
  const baseWords = useMemo(
    () => (track && lyrics ? buildWords(lyrics, track.durationMs) : []),
    [track, lyrics],
  );
  const tapKey = track ? `${track.id}:${baseWords.length}` : "";

  useEffect(() => {
    setTapState({ key: tapKey, taps: track ? loadTaps(track.id, baseWords.length) : EMPTY_TAPS });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tapKey]);

  const taps = tapState.key === tapKey ? tapState.taps : EMPTY_TAPS;
  const words = useMemo(() => applyTaps(baseWords, taps), [baseWords, taps]);
  const tappedCount = taps.filter((t) => t != null).length;

  const commitTaps = useCallback(
    (next: Taps) => {
      if (!track) return;
      const n = baseWords.length;
      const normalized = Array.from({ length: n }, (_, k) => next[k] ?? null);
      setTapState({ key: tapKey, taps: normalized });
      saveTaps(track.id, n, normalized);
    },
    [track, baseWords.length, tapKey],
  );

  const nextNonEmpty = useCallback(
    (i: number) => {
      while (i < words.length && words[i].text === "") i++;
      return i;
    },
    [words],
  );

  const prevNonEmpty = useCallback(
    (i: number) => {
      while (i >= 0 && words[i]?.text === "") i--;
      return i;
    },
    [words],
  );

  // ---- loop render ----
  useEffect(() => {
    let raf = 0;
    let lastIdx = -2;
    let lastGap: boolean | null = null;

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const c = clockRef.current;
      if (!c) return;
      const pos = clockAt(c, performance.now()) + offsetRef.current;
      posRef.current = pos;
      if (timeElRef.current) timeElRef.current.textContent = formatTime(pos);

      const idx = findActive(words, pos);
      const w = words[idx];
      const gap = !w || w.text === "" || pos > w.end + GAP_LINGER_MS;
      if (idx !== lastIdx) {
        lastIdx = idx;
        setActive(idx);
      }
      if (gap !== lastGap) {
        lastGap = gap;
        setInGap(gap);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [words]);

  // ---- offset ----
  const changeOffset = useCallback(
    (delta: number) => {
      if (!track) return;
      const next = offsetRef.current + delta;
      offsetRef.current = next;
      setOffset(next);
      saveOffset(track.id, next);
      flash(`offset ${next > 0 ? "+" : ""}${next} ms`);
    },
    [track, flash],
  );

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();

      if (key === "f" && !e.repeat) return toggleFullscreen();
      if (key === "c" && !e.repeat) {
        const next = colorMode === "album" ? "preset" : "album";
        setColorMode(next);
        return flash(`warna: ${next === "album" ? "cover album" : "palet preset"}`);
      }
      if (!track) return;
      if (key === "[" || key === "]") return changeOffset(key === "]" ? OFFSET_STEP_MS : -OFFSET_STEP_MS);

      if (key === "r" && !e.repeat) {
        if (recording) {
          setRecording(false);
          flash("rekam selesai");
        } else if (words.length) {
          setRecPointer(nextNonEmpty(Math.max(0, findActive(words, posRef.current) + 1)));
          setRecording(true);
          flash("mode rekam: Space tiap kata muncul");
        }
        return;
      }

      if (!recording) return;

      if (key === "escape") {
        setRecording(false);
        return flash("rekam selesai");
      }
      if (key === " ") {
        e.preventDefault();
        if (e.repeat) return;
        if (recPointer >= words.length) return flash("semua kata sudah direkam");
        const next = [...taps];
        next[recPointer] = Math.round(posRef.current);
        commitTaps(next);
        setRecPointer(nextNonEmpty(recPointer + 1));
        return;
      }
      if (key === "backspace") {
        e.preventDefault();
        const i = prevNonEmpty(recPointer - 1);
        if (i < 0) return;
        const next = [...taps];
        next[i] = null;
        commitTaps(next);
        setRecPointer(i);
        return;
      }
      if (key === "x" && !e.repeat) {
        commitTaps([]);
        flash("rekaman tap lagu ini dihapus");
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [track, recording, recPointer, words, taps, colorMode, changeOffset, commitTaps, nextNonEmpty, prevNonEmpty, flash]);

  // ---- sembunyikan kursor & kontrol saat diam ----
  useEffect(() => {
    let t: number | undefined;
    const wake = () => {
      setUiVisible(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setUiVisible(false), 2500);
    };
    wake();
    const evs = ["pointermove", "pointerdown", "keydown"] as const;
    evs.forEach((ev) => window.addEventListener(ev, wake));
    return () => {
      window.clearTimeout(t);
      evs.forEach((ev) => window.removeEventListener(ev, wake));
    };
  }, []);

  const palette = useMemo(
    () => (colorMode === "album" && albumColor ? linePalette(albumColor) : PRESET),
    [colorMode, albumColor],
  );

  const handleLogout = useCallback(() => {
    logout();
    setAuthed(false);
  }, []);

  // ---- render ----
  if (authed === null) return <main className="h-dvh bg-black" />;

  if (!authed) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center gap-8 bg-black px-6 text-center text-white">
        <h1 className="font-display text-[12vmin] leading-none">StyleLyric</h1>
        {isConfigured() ? (
          <button
            onClick={() => login()}
            className="rounded-full bg-[#1ed760] px-8 py-3 font-semibold text-black transition hover:scale-105"
          >
            Login dengan Spotify
          </button>
        ) : (
          <p className="max-w-md text-sm text-red-400">
            NEXT_PUBLIC_SPOTIFY_CLIENT_ID / NEXT_PUBLIC_SPOTIFY_REDIRECT_URI belum diisi di .env.local
          </p>
        )}
      </main>
    );
  }

  const idleMessage = !track
    ? "Tidak ada lagu yang diputar"
    : !isPlaying
      ? "Dijeda"
      : lyrics === null
        ? "Memuat lirik…"
        : lyrics.kind === "instrumental"
          ? "Instrumental"
          : lyrics.kind === "none"
            ? "Lirik tidak ditemukan"
            : lyrics.kind === "error"
              ? "Gagal memuat lirik"
              : words.length === 0
                ? "Lirik kosong"
                : null;

  const dispIdx = recording ? prevNonEmpty(recPointer - 1) : active;
  const dispWord = dispIdx >= 0 ? words[dispIdx] : undefined;
  const text = recording ? (dispWord?.text ?? null) : inGap ? null : (dispWord?.text ?? null);
  const lineIdx = dispWord?.lineIndex ?? 0;
  const bg = palette[lineIdx % palette.length];

  const mode =
    lyrics?.kind === "synced"
      ? tappedCount
        ? `LRC + tap ${tappedCount}/${words.length}`
        : "LRC (timing per kata estimasi)"
      : lyrics?.kind === "plain"
        ? tappedCount
          ? `tanpa timestamp + tap ${tappedCount}/${words.length}`
          : "tanpa timestamp (estimasi kasar)"
        : "—";

  return (
    <main
      className={`h-dvh w-screen select-none ${uiVisible || recording ? "" : "cursor-none"}`}
      onDoubleClick={toggleFullscreen}
    >
      {idleMessage ? (
        <IdleScreen track={track} message={status ?? idleMessage} />
      ) : (
        <WordDisplay
          text={text}
          wordKey={dispIdx}
          bg={bg}
          fg={textOn(bg)}
          hint={recording ? (words[recPointer]?.text ?? "(selesai)") : null}
        />
      )}

      <Controls
        visible={uiVisible}
        track={track}
        timeRef={timeElRef}
        offset={offset}
        mode={mode}
        colorMode={colorMode}
        recording={recording}
        recInfo={`${Math.min(recPointer, words.length)}/${words.length}`}
        onOffset={changeOffset}
        onFullscreen={toggleFullscreen}
        onLogout={handleLogout}
      />

      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-6 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-sm text-white">
          {toast}
        </div>
      )}
    </main>
  );
}
