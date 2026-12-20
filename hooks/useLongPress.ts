'use client';

import { useCallback, useEffect, useRef } from 'react';

export function useLongPress(onLongPress: () => void, delayMs = 650) {
  const timer = useRef<number | undefined>(undefined);
  const callback = useRef(onLongPress);

  useEffect(() => {
    callback.current = onLongPress;
  });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const cancel = useCallback(() => window.clearTimeout(timer.current), []);
  const start = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => callback.current(), delayMs);
  }, [delayMs]);

  return { onPointerDown: start, onPointerUp: cancel, onPointerLeave: cancel, onPointerCancel: cancel };
}
