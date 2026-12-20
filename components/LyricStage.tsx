"use client";

import ColorStage from "@/components/ColorStage";
import FramesDisplay from "@/components/FramesDisplay";
import InstrumentalStage from "@/components/InstrumentalStage";
import KaraokeDisplay from "@/components/KaraokeDisplay";
import PageDisplay from "@/components/PageDisplay";
import PosterDisplay from "@/components/PosterDisplay";
import type { Gap } from "@/hooks/useActiveWord";
import { HIGHLIGHTERS, invertCombo, type Combo } from "@/lib/color";
import { CLASSIC_SCENE, enterFor, isEmphasis, isStrobed, sceneForLine } from "@/lib/scenes";
import type { Track } from "@/lib/spotify";
import type { StylePlan } from "@/lib/styles";
import { findLine, type LineGroup, type Word } from "@/lib/timing";

type Props = {
  /** Gaya per baris (mode campur bisa beda-beda dalam satu lagu). */
  stylePlan: StylePlan;
  track: Track;
  words: Word[];
  lines: LineGroup[];
  activeIndex: number;
  gap: Gap | null;
  /** Seed per lagu: menentukan urutan warna, scene, dan visual. */
  seed: number;
  combos: Combo[];
  /** Terisi saat mode rekam tap aktif. */
  recording: { lastTapped: number; nextText: string } | null;
  instrumentalSong: boolean;
};

/** Lama satu tema visual di jeda instrumental, dan di lagu yang full instrumental. */
const GAP_STEP_MS = 4500;
const INSTRUMENTAL_SONG_STEP_MS = 8000;
const UPCOMING_LINES = 2;

/** Memilih tampilan untuk kondisi sekarang: visual instrumental, atau lirik sesuai gaya. */
export default function LyricStage(props: Props) {
  const { stylePlan, track, words, lines, activeIndex, gap, seed, combos, recording } = props;
  const comboIndexOfLine = (lineIndex: number) => (seed + Math.max(0, lineIndex)) % combos.length;
  const comboOfLine = (lineIndex: number) => combos[comboIndexOfLine(lineIndex)];

  const instrumental = (key: string, visualSeed: number, lineIndex: number, stepMs: number) => (
    <InstrumentalStage
      key={key}
      seed={visualSeed}
      combos={combos}
      firstComboIndex={comboIndexOfLine(lineIndex)}
      title={track.name}
      artist={track.artists.join(", ")}
      stepMs={stepMs}
    />
  );

  if (props.instrumentalSong) return instrumental("song", seed, 0, INSTRUMENTAL_SONG_STEP_MS);
  // Jeda panjang: tema dan warna berganti-ganti, mulai dari warna baris berikutnya
  if (!recording && gap?.long) return instrumental(`gap-${gap.id}`, seed + gap.id, gap.nextLine, GAP_STEP_MS);

  const index = recording ? recording.lastTapped : activeIndex;
  const word: Word | undefined = words[index];
  const dimmed = !recording && gap !== null;
  const lineIndex = word?.lineIndex ?? gap?.nextLine ?? 0;

  // Mode rekam selalu poster, karena butuh petunjuk kata berikutnya
  const style = stylePlan.get(lineIndex) ?? "poster";
  switch (recording ? "poster" : style) {
    case "classic":
      return (
        <ColorStage combo={comboOfLine(lineIndex)} wipe={CLASSIC_SCENE.wipe}>
          <PosterDisplay
            text={word?.text || null}
            wordKey={index}
            enter="pop"
            tilt={0}
            textStyle="solid"
            place="center"
            emphasis={false}
            dimmed={dimmed}
          />
        </ColorStage>
      );

    case "frames":
      return (
        <ColorStage combo={comboOfLine(lineIndex)} wipe="circle">
          <FramesDisplay text={word?.text || null} wordKey={index} dimmed={dimmed} />
        </ColorStage>
      );

    case "karaoke": {
      // Saat jeda, tampilkan baris yang akan datang tanpa sorotan
      const at = findLine(lines, dimmed && gap ? gap.nextLine : lineIndex);
      const group = lines[at];
      if (!group) return null;
      const wordsOf = (g: LineGroup) => words.slice(g.first, g.last + 1);
      return (
        <ColorStage combo={comboOfLine(group.lineIndex)} wipe="up">
          <KaraokeDisplay
            combo={comboOfLine(group.lineIndex)}
            line={wordsOf(group)}
            lineKey={group.lineIndex}
            activeIndex={dimmed ? -1 : index}
            firstIndex={group.first}
            upcoming={lines.slice(at + 1, at + 1 + UPCOMING_LINES).map(wordsOf)}
          />
        </ColorStage>
      );
    }

    case "page":
      return (
        <PageDisplay
          words={words}
          activeIndex={dimmed ? -1 : index}
          activeLine={dimmed && gap ? gap.nextLine : lineIndex}
          marker={HIGHLIGHTERS[(seed + lineIndex) % HIGHLIGHTERS.length]}
        />
      );

    default: {
      const scene = sceneForLine(seed, lineIndex);
      const base = comboOfLine(lineIndex);
      const combo = word && !dimmed && isStrobed(scene, word) ? invertCombo(base) : base;
      // Strobo di dalam satu baris = potong langsung; ganti baris = wipe milik scene
      const wipe = scene.strobe && word && word.indexInLine > 0 ? "cut" : scene.wipe;
      return (
        <ColorStage combo={combo} wipe={wipe}>
          <PosterDisplay
            text={word?.text || null}
            wordKey={index}
            enter={word ? enterFor(scene, word) : "pop"}
            tilt={scene.tilt}
            textStyle={scene.text}
            place={scene.place}
            emphasis={!!word && isEmphasis(word)}
            dimmed={dimmed}
            hint={recording?.nextText ?? null}
          />
        </ColorStage>
      );
    }
  }
}
