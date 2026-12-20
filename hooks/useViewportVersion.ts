"use client";

import { useLayoutEffect, useState } from "react";

/** Angka yang naik setiap ukuran layar berubah atau font selesai dimuat. Pakai sebagai dependency ukur ulang. */
export function useViewportVersion(): number {
  const [version, setVersion] = useState(0);

  useLayoutEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener("resize", bump);
    document.fonts?.ready.then(bump);
    return () => window.removeEventListener("resize", bump);
  }, []);

  return version;
}
