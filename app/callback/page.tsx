"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { exchangeCode } from "@/lib/spotify";

export default function CallbackPage() {
  const router = useRouter();
  const ran = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Strict mode menjalankan effect dua kali; code hanya bisa ditukar sekali
    if (ran.current) return;
    ran.current = true;

    const p = new URLSearchParams(window.location.search);
    const err = p.get("error");
    const code = p.get("code");
    if (err) return setError(err === "access_denied" ? "Akses ditolak" : err);
    if (!code) return setError("Parameter code tidak ada");

    exchangeCode(code, p.get("state"))
      .then(() => router.replace("/"))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [router]);

  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-4 bg-black text-white">
      {error ? (
        <>
          <p className="text-lg">Login gagal: {error}</p>
          <a href="/" className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-black">
            Kembali
          </a>
        </>
      ) : (
        <p className="text-sm uppercase tracking-widest text-white/60">Menghubungkan Spotify…</p>
      )}
    </main>
  );
}
