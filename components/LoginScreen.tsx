'use client';

import { isConfigured, login } from '@/lib/spotify';

export default function LoginScreen() {
  return (
    <main className='flex h-dvh flex-col items-center justify-center gap-8 bg-black px-6 text-center text-white'>
      <h1 className='font-display text-[12vmin] leading-none'>StyleLyric</h1>
      {isConfigured() ? (
        <button
          onClick={() => login()}
          className='rounded-full bg-[#1ed760] px-8 py-3 font-semibold text-black transition hover:scale-105'
        >
          Login dengan Spotify
        </button>
      ) : (
        <p className='max-w-md text-sm text-red-400'>
          NEXT_PUBLIC_SPOTIFY_CLIENT_ID / NEXT_PUBLIC_SPOTIFY_REDIRECT_URI belum diisi di .env.local
        </p>
      )}
    </main>
  );
}
