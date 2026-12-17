'use client';
import { useSyncExternalStore } from 'react';

const RM = '(prefers-reduced-motion: reduce)';

/** prefers-reduced-motion, an toàn khi hydrate (server = false) và tự cập nhật khi người dùng đổi cài đặt */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(RM);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(RM).matches,
    () => false,
  );
}
