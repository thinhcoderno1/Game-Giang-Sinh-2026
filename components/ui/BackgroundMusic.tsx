'use client';

import { Music } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { getMusicStatus, startBackgroundMusic, subscribeMusicStatus } from '@/lib/client/sound';

const gestures = ['mousedown', 'pointerup', 'touchend', 'keydown', 'click'];
const getServerMusicStatus = () => 'unavailable' as const;

export function BackgroundMusic() {
  const status = useSyncExternalStore(subscribeMusicStatus, getMusicStatus, getServerMusicStatus);

  useEffect(() => {
    const resume = () => startBackgroundMusic();
    const activate = (event: Event) => { if (event.isTrusted) startBackgroundMusic(true); };
    for (const event of gestures) window.addEventListener(event, activate, { capture: true, passive: true });
    window.addEventListener('focus', resume);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    resume();
    return () => {
      for (const event of gestures) window.removeEventListener(event, activate, true);
      window.removeEventListener('focus', resume);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, []);

  if (status !== 'waiting') return null;
  return (
    <button
      type="button"
      className="btn btn-secondary fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3 z-40 shadow-md lg:bottom-4"
      onClick={() => startBackgroundMusic(true)}
    >
      <Music size={16} aria-hidden /> Bật nhạc nền
    </button>
  );
}
