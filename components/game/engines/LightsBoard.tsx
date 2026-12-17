'use client';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { applyPresses, type LightsPublic } from '@/lib/game/engines/lights';
import type { BoardProps } from './types';

const STATE_LABEL: Record<number, string> = { 0: 'Tắt', 1: 'Chờ', 2: 'Lỗi' };

/** Đèn của một "máy chủ": 0 tắt · (mod 2) 1 = lỗi · (mod 3) 1 = chờ, 2 = lỗi. Có chữ + biểu tượng, không chỉ dựa vào màu. */
function NodeIcon({ value, modulus, solved, reducedMotion }: { value: number; modulus: number; solved: boolean; reducedMotion: boolean }) {
  const isError = value !== 0 && (modulus === 2 || value === 2);
  const isWait = modulus === 3 && value === 1;
  const led = solved ? '#7fe0a8' : isError ? '#ed6271' : isWait ? '#ffc247' : '#24346e';
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
      <rect x="18" y="14" width="64" height="72" rx="9" fill={value === 0 ? '#0a1d4f' : '#102681'} stroke={solved ? '#2fb36f' : '#4558a4'} strokeWidth="3" />
      <rect x="27" y="24" width="46" height="7" rx="2" fill="#1d3591" />
      <rect x="27" y="36" width="46" height="7" rx="2" fill="#1d3591" />
      <circle cx="50" cy="62" r="11" fill={led} className={isError && !solved && !reducedMotion ? 'animate-glow' : undefined} />
      {isError && !solved && <path d="M45 57l10 10M55 57l-10 10" stroke="#3d0b10" strokeWidth="4" strokeLinecap="round" />}
      {isWait && !solved && <path d="M50 55v7l5 4" stroke="#4a3200" strokeWidth="4" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

/** Bảng "Khởi động lại cụm máy": bấm 1 máy làm đổi trạng thái máy đó và các máy theo mẫu (kề / chéo). */
export function LightsBoard({ publicData, state, onChange, disabled, reducedMotion, solved }: BoardProps<LightsPublic>) {
  const { size, modulus, variant } = publicData;
  const [focus, setFocus] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const lights = useMemo(() => applyPresses(publicData, publicData.initial, state), [publicData, state]);
  const totalPresses = state.reduce((s, v) => s + v, 0);
  const remaining = lights.filter((v) => v !== 0).length;

  const press = (i: number) => {
    if (disabled) return;
    const next = state.slice();
    next[i] = ((next[i] ?? 0) + 1) % modulus;
    onChange(next, { cell: i });
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const r = Math.floor(i / size);
    const c = i % size;
    let next = -1;
    if (e.key === 'ArrowRight') next = r * size + Math.min(size - 1, c + 1);
    else if (e.key === 'ArrowLeft') next = r * size + Math.max(0, c - 1);
    else if (e.key === 'ArrowDown') next = Math.min(size - 1, r + 1) * size + c;
    else if (e.key === 'ArrowUp') next = Math.max(0, r - 1) * size + c;
    else if (e.key === 'Home') next = r * size;
    else if (e.key === 'End') next = r * size + size - 1;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      press(i);
      return;
    }
    if (next >= 0) {
      e.preventDefault();
      setFocus(next);
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-cell="${next}"]`)?.focus();
    }
  };

  const valueLabel = (v: number) => (modulus === 3 ? STATE_LABEL[v] ?? '' : v === 0 ? 'Tắt' : 'Lỗi');
  const rows = Array.from({ length: size }, (_, r) => r);

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <p className="text-xs text-fog" aria-live="polite">
        {solved ? 'Toàn bộ cụm máy đã ổn định.' : `Còn ${remaining} máy chưa Tắt · Đã bấm ${totalPresses} lần`}
        {variant === 'cross' ? ' · Mẫu: chéo' : ''}
      </p>
      <div
        ref={gridRef}
        role="grid"
        aria-label={`Cụm máy ${size}×${size}`}
        aria-disabled={disabled || undefined}
        className={`grid w-full max-w-md gap-1.5 rounded-xl border-2 bg-night-950 p-2 transition-colors ${solved ? 'border-pine-400' : 'border-signal/25'}`}
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      >
        {rows.map((r) => (
          <div key={r} role="row" className="contents">
            {rows.map((c) => {
              const i = r * size + c;
              const v = lights[i] ?? 0;
              const label = valueLabel(v);
              return (
                <button
                  key={i}
                  type="button"
                  role="gridcell"
                  data-cell={i}
                  tabIndex={i === focus ? 0 : -1}
                  aria-label={`Máy hàng ${r + 1}, cột ${c + 1}: ${label}${state[i] ? `, đã bấm ${state[i]} lần` : ''}`}
                  aria-disabled={disabled || undefined}
                  onClick={() => press(i)}
                  onFocus={() => setFocus(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={`relative aspect-square select-none touch-manipulation rounded-lg bg-night-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal ${
                    disabled ? 'cursor-default' : 'cursor-pointer hover:bg-night-700'
                  } ${solved ? 'shadow-[0_0_10px_rgba(47,179,111,0.45)]' : ''} ${reducedMotion ? '' : 'transition-colors duration-150'}`}
                >
                  <NodeIcon value={v} modulus={modulus} solved={solved} reducedMotion={reducedMotion} />
                  {modulus === 3 && (
                    <span className="absolute inset-x-0 bottom-0.5 text-center text-[10px] font-semibold leading-none text-mist" aria-hidden>
                      {label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {modulus === 3 && (
        <p className="text-[11px] text-fog" aria-hidden>
          Vòng trạng thái: Tắt → Chờ → Lỗi → Tắt
        </p>
      )}
    </div>
  );
}
