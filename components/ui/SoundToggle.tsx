'use client';
import { Music, Music2, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { getPrefsSnapshot, play, resumeAfterGesture, setPrefs, subscribe } from '@/lib/client/sound';

const subscribeStore = (cb: () => void) => subscribe(() => cb());
const serverSnapshot = () => null;

export function SoundToggle() {
  const prefs = useSyncExternalStore(subscribeStore, getPrefsSnapshot, serverSnapshot);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstSliderRef = useRef<HTMLInputElement>(null);
  const panelId = useId();
  const musicId = useId();
  const sfxId = useId();

  // Mở khóa âm thanh ở thao tác đầu tiên (chính sách autoplay): nhạc chỉ phát sau gesture
  useEffect(() => {
    const onFirst = () => {
      resumeAfterGesture();
      window.removeEventListener('pointerdown', onFirst);
      window.removeEventListener('keydown', onFirst);
    };
    window.addEventListener('pointerdown', onFirst);
    window.addEventListener('keydown', onFirst);
    return () => {
      window.removeEventListener('pointerdown', onFirst);
      window.removeEventListener('keydown', onFirst);
    };
  }, []);

  // Bảng âm lượng: focus vào thanh trượt đầu, Escape/bấm ra ngoài để đóng
  useEffect(() => {
    if (!open) return;
    firstSliderRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && e.target instanceof Node && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  if (!prefs) return <div className="h-10 w-[126px]" />;
  return (
    <div ref={rootRef} className="relative flex items-center gap-1" role="group" aria-label="Âm thanh">
      <button
        type="button"
        className="btn btn-ghost !min-h-10 !px-2.5"
        aria-pressed={prefs.music}
        aria-label={prefs.music ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
        title={prefs.music ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
        onClick={() => setPrefs({ music: !prefs.music })}
      >
        {prefs.music ? <Music size={18} /> : <Music2 size={18} className="opacity-50" />}
      </button>
      <button
        type="button"
        className="btn btn-ghost !min-h-10 !px-2.5"
        aria-pressed={prefs.sfx}
        aria-label={prefs.sfx ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
        title={prefs.sfx ? 'Tắt hiệu ứng âm thanh' : 'Bật hiệu ứng âm thanh'}
        onClick={() => setPrefs({ sfx: !prefs.sfx })}
      >
        {prefs.sfx ? <Volume2 size={18} /> : <VolumeX size={18} className="opacity-50" />}
      </button>
      <button
        ref={triggerRef}
        type="button"
        className="btn btn-ghost !min-h-10 !px-2.5"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        aria-label="Chỉnh âm lượng"
        title="Chỉnh âm lượng"
        onClick={() => setOpen((v) => !v)}
      >
        <SlidersHorizontal size={18} />
      </button>
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Âm lượng"
          className="rack absolute right-0 top-full z-50 mt-2 w-64 border-signal/20 p-4 text-sm"
        >
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor={musicId} className="font-semibold text-snow">
                  Nhạc nền
                </label>
                <span className="tabular-nums text-mist" aria-hidden="true">
                  {prefs.musicVolume}%
                </span>
              </div>
              <input
                ref={firstSliderRef}
                id={musicId}
                type="range"
                min={0}
                max={100}
                step={5}
                value={prefs.musicVolume}
                aria-valuetext={`${prefs.musicVolume}%${prefs.music ? '' : ' (đang tắt)'}`}
                className={`w-full accent-[#5fb6ff] ${prefs.music ? '' : 'opacity-60'}`}
                onChange={(e) => setPrefs({ musicVolume: Number(e.target.value) })}
              />
              {!prefs.music && <p className="mt-1 text-xs text-mist">Nhạc nền đang tắt.</p>}
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor={sfxId} className="font-semibold text-snow">
                  Hiệu ứng
                </label>
                <span className="tabular-nums text-mist" aria-hidden="true">
                  {prefs.sfxVolume}%
                </span>
              </div>
              <input
                id={sfxId}
                type="range"
                min={0}
                max={100}
                step={5}
                value={prefs.sfxVolume}
                aria-valuetext={`${prefs.sfxVolume}%${prefs.sfx ? '' : ' (đang tắt)'}`}
                className={`w-full accent-[#5fb6ff] ${prefs.sfx ? '' : 'opacity-60'}`}
                onChange={(e) => setPrefs({ sfxVolume: Number(e.target.value) })}
                onPointerUp={() => play('select')}
                onKeyUp={(e) => {
                  if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') play('select');
                }}
              />
              {!prefs.sfx && <p className="mt-1 text-xs text-mist">Hiệu ứng đang tắt.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
