import type { Metadata } from "next";
import { safeNextPath } from "@/lib/access";

export const metadata: Metadata = {
  title: "StyleLyric",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

export default async function UnlockPage({ searchParams }: Props) {
  const { next, error } = await searchParams;

  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-8 bg-black px-6 text-white">
      <h1 className="font-display text-[10vmin] leading-none">StyleLyric</h1>
      <form action="/api/unlock" method="post" className="flex w-full max-w-xs flex-col gap-3">
        <input type="hidden" name="next" value={safeNextPath(next)} />
        <input
          type="password"
          name="password"
          required
          autoFocus
          autoComplete="current-password"
          placeholder="Password"
          className="rounded-full bg-white/10 px-5 py-3 text-center outline-none ring-white/40 focus:ring-2"
        />
        <button type="submit" className="rounded-full bg-white px-5 py-3 font-semibold text-black">
          Masuk
        </button>
        {error && <p className="text-center text-sm text-red-400">Password salah</p>}
      </form>
    </main>
  );
}
