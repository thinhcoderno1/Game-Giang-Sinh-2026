'use client';

import { useEffect } from 'react';
import { startBackgroundMusic } from '@/lib/client/sound';

export function BackgroundMusic() {
  useEffect(() => {
    startBackgroundMusic();
    window.addEventListener('pointerup', startBackgroundMusic, true);
    window.addEventListener('keydown', startBackgroundMusic, true);
    window.addEventListener('click', startBackgroundMusic, true);
    window.addEventListener('pageshow', startBackgroundMusic);
    document.addEventListener('visibilitychange', startBackgroundMusic);
    return () => {
      window.removeEventListener('pointerup', startBackgroundMusic, true);
      window.removeEventListener('keydown', startBackgroundMusic, true);
      window.removeEventListener('click', startBackgroundMusic, true);
      window.removeEventListener('pageshow', startBackgroundMusic);
      document.removeEventListener('visibilitychange', startBackgroundMusic);
    };
  }, []);

  return null;
}
