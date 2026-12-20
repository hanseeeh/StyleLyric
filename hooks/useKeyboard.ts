'use client';

import { useEffect, useRef } from 'react';

type KeyBindings = Record<string, (event: KeyboardEvent) => void>;

export function useKeyboard(bindings: KeyBindings, repeatable: readonly string[] = []) {
  const bindingsRef = useRef(bindings);
  const repeatableRef = useRef(repeatable);

  useEffect(() => {
    bindingsRef.current = bindings;
    repeatableRef.current = repeatable;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (event.repeat && !repeatableRef.current.includes(key)) return;
      bindingsRef.current[key]?.(event);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
