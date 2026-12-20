/* eslint-disable @next/next/no-img-element */
import type { Track } from "@/lib/spotify";

type Props = { track: Track | null; message: string };

export default function IdleScreen({ track, message }: Props) {
  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-neutral-950 text-white">
      {track?.albumArt && (
        <img
          src={track.albumArt}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-3xl"
        />
      )}

      <div className="relative flex flex-col items-center gap-6 px-8 text-center md:flex-row md:gap-10 md:text-left">
        {track?.albumArt ? (
          <img
            src={track.albumArt}
            alt={track.album}
            className="h-[42vmin] w-[42vmin] rounded-lg object-cover shadow-2xl"
          />
        ) : (
          <div className="font-display text-[10vmin] leading-none">StyleLyric</div>
        )}

        <div className="max-w-xl">
          {track && (
            <>
              <h1 className="font-display text-4xl leading-tight md:text-6xl">{track.name}</h1>
              <p className="mt-2 text-lg text-white/80 md:text-2xl">{track.artists.join(", ")}</p>
            </>
          )}
          <p className="mt-6 text-sm uppercase tracking-widest text-white/50">{message}</p>
        </div>
      </div>
    </div>
  );
}
