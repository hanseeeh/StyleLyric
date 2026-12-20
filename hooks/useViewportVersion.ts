'use client';

import { useLayoutEffect, useState } from 'react';

export function useViewportVersion(): number {
  const [version, setVersion] = useState(0);

  useLayoutEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener('resize', bump);
    document.fonts?.ready.then(bump);
    return () => window.removeEventListener('resize', bump);
  }, []);

  return version;
}
