"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import ColorStage from "@/components/ColorStage";
import Controls from "@/components/Controls";
import IdleScreen from "@/components/IdleScreen";
import InstrumentalVisual from "@/components/InstrumentalVisual";
import LoginScreen from "@/components/LoginScreen";
import WordDisplay from "@/components/WordDisplay";
import { useActiveWord } from "@/hooks/useActiveWord";
import { useKeyboard } from "@/hooks/useKeyboard";
import { useOffset } from "@/hooks/useOffset";
import { usePlayback } from "@/hooks/usePlayback";
import { useTapRecorder } from "@/hooks/useTapRecorder";
import { useToast } from "@/hooks/useToast";
import { useAlbumColor, useLyrics } from "@/hooks/useTrackAssets";
import { useUserActive } from "@/hooks/useUserActive";
import { clockAt } from "@/lib/clock";
import { linePalette, PRESET, textOn } from "@/lib/color";
import { formatSigned, formatTime } from "@/lib/format";
import { toggleFullscreen } from "@/lib/fullscreen";
import type { Lyrics } from "@/lib/lyrics";
import { enterFor, hashString, sceneForLine } from "@/lib/scenes";
import type { Track } from "@/lib/spotify";
import { buildWords } from "@/lib/timing";

type ColorMode = "album" | "preset";

const OFFSET_STEP_MS = 50;
const UI_HIDE_AFTER_MS = 2500;
const INSTRUMENTAL_CYCLE_MS = 15_000;

function idleReason(track: Track | null, isPlaying: boolean, lyrics: Lyrics | null, wordCount: number) {
  if (!track) return "Tidak ada lagu yang diputar";
  if (!isPlaying) return "Dijeda";
  if (!lyrics) return "Memuat lirik…";
  if (lyrics.kind === "none") return "Lirik tidak ditemukan";
  if (lyrics.kind === "error") return "Gagal memuat lirik";
  if (lyrics.kind === "instrumental") return null; // ditangani InstrumentalVisual
  return wordCount ? null : "Lirik kosong";
}

function lyricModeLabel(lyrics: Lyrics | null, tapped: number, total: number): string {
  const tapInfo = ` + tap ${tapped}/${total}`;
  if (lyrics?.kind === "synced") return tapped ? `LRC${tapInfo}` : "LRC (timing per kata estimasi)";
  if (lyrics?.kind === "plain") return tapped ? `tanpa timestamp${tapInfo}` : "tanpa timestamp (estimasi kasar)";
  if (lyrics?.kind === "instrumental") return "instrumental";
  return "—";
}

export default function Home() {
  const { authed, error, track, isPlaying, clockRef, signOut } = usePlayback();
  const lyrics = useLyrics(track);
  const albumColor = useAlbumColor(track);
  const { offset, offsetRef, nudge } = useOffset(track?.id ?? null);
  const toast = useToast();
  const userActive = useUserActive(UI_HIDE_AFTER_MS);
  const [colorMode, setColorMode] = useState<ColorMode>("album");
  const timeRef = useRef<HTMLSpanElement>(null);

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
  const { index: activeIndex, gap } = useActiveWord(words, getPos, showTime);

  const palette = useMemo(
    () => (colorMode === "album" && albumColor ? linePalette(albumColor) : PRESET),
    [colorMode, albumColor],
  );

  const changeOffset = (deltaMs: number) => {
    const next = nudge(deltaMs);
    if (next != null) toast.show(`offset ${formatSigned(next)} ms`);
  };

  const stopRecording = () => {
    recorder.stop();
    toast.show("rekam selesai");
  };

  useKeyboard(
    {
      f: toggleFullscreen,
      c: () => {
        const next = colorMode === "album" ? "preset" : "album";
        setColorMode(next);
        toast.show(next === "album" ? "warna: cover album" : "warna: palet preset");
      },
      "[": () => changeOffset(-OFFSET_STEP_MS),
      "]": () => changeOffset(OFFSET_STEP_MS),
      r: () => {
        if (recorder.recording) stopRecording();
        else if (recorder.start()) toast.show("mode rekam: tekan Space tiap kata muncul");
      },
      escape: () => {
        if (recorder.recording) stopRecording();
      },
      " ": (e) => {
        if (!recorder.recording) return;
        e.preventDefault();
        if (!recorder.tap()) toast.show("semua kata sudah direkam");
      },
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
  const seed = track ? hashString(track.id) : 0;
  const colorOfLine = (lineIndex: number) => palette[(seed + Math.max(0, lineIndex)) % palette.length];

  const renderInstrumental = (visualSeed: number, lineIndex: number, nextStart: number | null, cycleMs?: number) => {
    const bg = colorOfLine(lineIndex);
    return (
      <ColorStage bg={bg} fg={textOn(bg)} wipe="circle">
        <InstrumentalVisual
          seed={visualSeed}
          title={track?.name ?? ""}
          artist={track?.artists.join(", ") ?? ""}
          nextStart={nextStart}
          getPos={getPos}
          cycleMs={cycleMs}
        />
      </ColorStage>
    );
  };

  const renderStage = () => {
    if (lyrics?.kind === "instrumental") return renderInstrumental(seed, 0, null, INSTRUMENTAL_CYCLE_MS);
    // Jeda panjang dapat visual; warnanya sudah warna baris berikutnya, jadi transisi ke lirik mulus
    if (!recorder.recording && gap?.long) return renderInstrumental(seed + gap.id, gap.nextLine, gap.nextStart);

    const displayIndex = recorder.recording ? recorder.lastTapped : activeIndex;
    const word = words[displayIndex];
    const scene = sceneForLine(seed, word?.lineIndex ?? 0);
    const bg = colorOfLine(word?.lineIndex ?? 0);

    return (
      <ColorStage bg={bg} fg={textOn(bg)} wipe={scene.wipe}>
        <WordDisplay
          text={word?.text || null}
          wordKey={displayIndex}
          enter={word ? enterFor(scene, word) : "pop"}
          tilt={scene.tilt}
          outline={scene.outline}
          dimmed={!recorder.recording && gap !== null}
          hint={recorder.recording ? recorder.nextText : null}
        />
      </ColorStage>
    );
  };

  return (
    <main
      className={`h-dvh w-screen select-none ${userActive || recorder.recording ? "" : "cursor-none"}`}
      onDoubleClick={toggleFullscreen}
    >
      {reason ? <IdleScreen track={track} message={error ?? reason} /> : renderStage()}

      <Controls
        visible={userActive}
        track={track}
        timeRef={timeRef}
        offset={offset}
        mode={lyricModeLabel(lyrics, recorder.tappedCount, words.length)}
        colorMode={colorMode}
        recording={recorder.recording}
        recordProgress={`${Math.min(recorder.pointer, words.length)}/${words.length}`}
        onOffset={changeOffset}
        onFullscreen={toggleFullscreen}
        onLogout={signOut}
      />

      {toast.message && (
        <div className="pointer-events-none fixed left-1/2 top-6 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-sm text-white">
          {toast.message}
        </div>
      )}
    </main>
  );
}
