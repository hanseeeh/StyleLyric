"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Controls from "@/components/Controls";
import HelpPanel from "@/components/HelpPanel";
import IdleScreen from "@/components/IdleScreen";
import LoginScreen from "@/components/LoginScreen";
import LyricStage from "@/components/LyricStage";
import TrackIntro from "@/components/TrackIntro";
import { useActiveWord } from "@/hooks/useActiveWord";
import { useKeyboard } from "@/hooks/useKeyboard";
import { useLongPress } from "@/hooks/useLongPress";
import { useOffset } from "@/hooks/useOffset";
import { usePlayback } from "@/hooks/usePlayback";
import { useTapRecorder } from "@/hooks/useTapRecorder";
import { useToast } from "@/hooks/useToast";
import { useAlbumColor, useLyrics } from "@/hooks/useTrackAssets";
import { useUserActive } from "@/hooks/useUserActive";
import { clockAt } from "@/lib/clock";
import { COLOR_MODE_LABEL, COLOR_MODES, combosFor, type ColorMode } from "@/lib/color";
import { formatSigned, formatTime } from "@/lib/format";
import { toggleFullscreen } from "@/lib/fullscreen";
import type { Lyrics } from "@/lib/lyrics";
import { hashString } from "@/lib/scenes";
import { login, type CommandResult, type PlayerCommand, type Track } from "@/lib/spotify";
import {
  loadStyleChoice,
  nextStyleChoice,
  planStyles,
  saveStyleChoice,
  STYLE_LABEL,
  type StyleChoice,
} from "@/lib/styles";
import { buildWords, groupLines, type Word } from "@/lib/timing";

const OFFSET_STEP_MS = 50;
const UI_HIDE_AFTER_MS = 2500;

const COMMAND_MESSAGE: Record<CommandResult, string | null> = {
  ok: null,
  "needs-relogin": "perlu izin kontrol musik, login ulang ke Spotify…",
  "premium-required": "kontrol musik dari browser butuh Spotify Premium",
  "no-device": "buka Spotify dulu di HP/PC, lalu putar lagu",
  error: "gagal mengirim perintah ke Spotify",
};

function idleReason(track: Track | null, isPlaying: boolean, lyrics: Lyrics | null, wordCount: number) {
  if (!track) return "Tidak ada lagu yang diputar";
  if (!isPlaying) return "Dijeda";
  if (!lyrics) return "Memuat lirik…";
  if (lyrics.kind === "none") return "Lirik tidak ditemukan";
  if (lyrics.kind === "error") return "Gagal memuat lirik";
  if (lyrics.kind === "instrumental") return null; // ditangani visual instrumental
  return wordCount ? null : "Lirik kosong";
}

/** Kapan lirik pertama mulai: null = lirik masih dimuat, -Infinity = tidak ada lirik untuk ditunggu. */
function firstWordMs(lyrics: Lyrics | null, words: Word[]): number | null {
  if (words.length) return words[0].start;
  return lyrics ? -Infinity : null;
}

function lyricModeLabel(lyrics: Lyrics | null, tapped: number, total: number): string {
  const tapInfo = ` + tap ${tapped}/${total}`;
  if (lyrics?.kind === "synced") return tapped ? `LRC${tapInfo}` : "LRC (timing per kata estimasi)";
  if (lyrics?.kind === "plain") return tapped ? `tanpa timestamp${tapInfo}` : "tanpa timestamp (estimasi kasar)";
  if (lyrics?.kind === "instrumental") return "instrumental";
  return "—";
}

export default function Home() {
  const { authed, error, track, isPlaying, clockRef, signOut, command } = usePlayback();
  const lyrics = useLyrics(track);
  const albumColor = useAlbumColor(track);
  const { offset, offsetRef, nudge } = useOffset(track?.id ?? null);
  const toast = useToast();
  const userActive = useUserActive(UI_HIDE_AFTER_MS);
  const [colorMode, setColorMode] = useState<ColorMode>("mix");
  const [styleChoice, setStyleChoice] = useState<StyleChoice>("auto");
  const [helpOpen, setHelpOpen] = useState(false);
  const timeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => setStyleChoice(loadStyleChoice()), []);

  /** Posisi lagu sekarang (ms) termasuk offset, null kalau tidak ada yang diputar. */
  const getPos = useCallback(() => {
    const clock = clockRef.current;
    return clock ? clockAt(clock, performance.now()) + offsetRef.current : null;
  }, [clockRef, offsetRef]);

  const showTime = useCallback((pos: number) => {
    if (timeRef.current) timeRef.current.textContent = formatTime(pos);
  }, []);

  const baseWords = useMemo(
    () => (track && lyrics ? buildWords(lyrics, track.durationMs) : []),
    [track, lyrics],
  );
  const recorder = useTapRecorder(track?.id ?? null, baseWords, getPos);
  const { words } = recorder;
  const lines = useMemo(() => groupLines(words), [words]);
  const { index: activeIndex, gap } = useActiveWord(words, getPos, showTime);
  const combos = useMemo(() => combosFor(colorMode, albumColor), [colorMode, albumColor]);
  const seed = track ? hashString(track.id) : 0;
  const stylePlan = useMemo(() => planStyles(styleChoice, lines, words, seed), [styleChoice, lines, words, seed]);

  const changeOffset = (deltaMs: number) => {
    const next = nudge(deltaMs);
    if (next != null) toast.show(`offset ${formatSigned(next)} ms`);
  };

  const cycleStyle = () => {
    const next = nextStyleChoice(styleChoice);
    setStyleChoice(next);
    saveStyleChoice(next);
    toast.show(`gaya: ${STYLE_LABEL[next]}`);
  };

  const cycleColor = () => {
    const next = COLOR_MODES[(COLOR_MODES.indexOf(colorMode) + 1) % COLOR_MODES.length];
    setColorMode(next);
    toast.show(`warna: ${COLOR_MODE_LABEL[next]}`);
  };

  const stopRecording = () => {
    recorder.stop();
    toast.show("rekam selesai");
  };

  const runCommand = async (cmd: PlayerCommand) => {
    const result = await command(cmd);
    const message = COMMAND_MESSAGE[result];
    if (message) toast.show(message);
    // Token lama belum punya izin kontrol: minta izin sekali lewat login ulang
    if (result === "needs-relogin") window.setTimeout(() => void login(), 1200);
  };
  const togglePlay = () => runCommand(isPlaying ? "pause" : "play");

  const toggleHelp = () => setHelpOpen((open) => !open);
  const longPress = useLongPress(() => setHelpOpen(true));

  useKeyboard(
    {
      h: toggleHelp,
      "?": toggleHelp,
      f: toggleFullscreen,
      s: cycleStyle,
      c: cycleColor,
      "[": () => changeOffset(-OFFSET_STEP_MS),
      "]": () => changeOffset(OFFSET_STEP_MS),
      r: () => {
        if (recorder.recording) stopRecording();
        else if (recorder.start()) toast.show("mode rekam: tekan Space tiap kata muncul");
      },
      escape: () => {
        if (recorder.recording) stopRecording();
        else setHelpOpen(false);
      },
      " ": (e) => {
        e.preventDefault();
        if (!recorder.recording) togglePlay();
        else if (!recorder.tap()) toast.show("semua kata sudah direkam");
      },
      n: () => runCommand("next"),
      p: () => runCommand("previous"),
      mediatracknext: () => runCommand("next"),
      mediatrackprevious: () => runCommand("previous"),
      mediaplaypause: togglePlay,
      backspace: (e) => {
        if (!recorder.recording) return;
        e.preventDefault();
        recorder.undo();
      },
      x: () => {
        if (!recorder.recording) return;
        recorder.clear();
        toast.show("rekaman tap lagu ini dihapus");
      },
    },
    ["[", "]"],
  );

  if (authed === null) return <main className="h-dvh bg-black" />;
  if (!authed) return <LoginScreen />;

  const reason = idleReason(track, isPlaying, lyrics, words.length);

  return (
    <main
      className={`h-dvh w-screen select-none ${userActive || recorder.recording ? "" : "cursor-none"}`}
      onDoubleClick={toggleFullscreen}
      {...longPress}
    >
      {reason || !track ? (
        <IdleScreen track={track} message={error ?? reason ?? ""} />
      ) : (
        <LyricStage
          stylePlan={stylePlan}
          track={track}
          words={words}
          lines={lines}
          activeIndex={activeIndex}
          gap={gap}
          seed={seed}
          combos={combos}
          recording={recorder.recording ? { lastTapped: recorder.lastTapped, nextText: recorder.nextText } : null}
          instrumentalSong={lyrics?.kind === "instrumental"}
        />
      )}

      {track && (
        <TrackIntro
          key={track.id}
          track={track}
          combo={combos[seed % combos.length]}
          getPos={getPos}
          firstWordMs={firstWordMs(lyrics, words)}
        />
      )}

      <Controls
        visible={userActive}
        track={track}
        timeRef={timeRef}
        recording={recorder.recording}
        recordProgress={`${Math.min(recorder.pointer, words.length)}/${words.length}`}
        onFullscreen={toggleFullscreen}
        isPlaying={isPlaying}
        onCommand={runCommand}
        onTogglePlay={togglePlay}
      />

      {helpOpen && (
        <HelpPanel
          offset={offset}
          lyricMode={lyricModeLabel(lyrics, recorder.tappedCount, words.length)}
          colorLabel={COLOR_MODE_LABEL[colorMode]}
          styleLabel={STYLE_LABEL[styleChoice]}
          onOffset={changeOffset}
          onCycleStyle={cycleStyle}
          onCycleColor={cycleColor}
          onFullscreen={toggleFullscreen}
          onLogout={signOut}
          onClose={() => setHelpOpen(false)}
        />
      )}

      {toast.message && (
        <div className="pointer-events-none fixed left-1/2 top-6 z-60 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-sm text-white">
          {toast.message}
        </div>
      )}
    </main>
  );
}
