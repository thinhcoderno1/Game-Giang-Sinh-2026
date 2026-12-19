'use client';
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { nonogramLineStatus, type NonogramPublic } from '@/lib/game/engines/nonogram';
import type { BoardProps } from './types';

type Mode = 'cycle' | 'fill' | 'mark';

const MODES: Array<{ id: Mode; label: string; hint: string }> = [
  { id: 'cycle', label: 'Xoay vòng', hint: 'Chạm: trống → tô → X → trống' },
  { id: 'fill', label: 'Tô', hint: 'Chạm để tô / bỏ tô' },
  { id: 'mark', label: 'Đánh dấu X', hint: 'Chạm để đánh dấu ô chắc chắn trống' },
];

function applyMode(v: number, mode: Mode): number {
  if (mode === 'fill') return v === 1 ? 0 : 1;
  if (mode === 'mark') return v === 2 ? 0 : 2;
  return (v + 1) % 3;
}

/** Bảng "Khôi phục ảnh dữ liệu" (Nonogram): gợi ý hàng bên trái, gợi ý cột phía trên. */
export function NonogramBoard({ publicData, state, onChange, disabled, reducedMotion, solved }: BoardProps<NonogramPublic>) {
  const { size: n, rows, cols } = publicData;
  const [mode, setMode] = useState<Mode>('cycle');
  const [focus, setFocus] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const status = useMemo(() => nonogramLineStatus(publicData, state), [publicData, state]);
  const small = n >= 10;

  const setValue = (i: number, v: number) => {
    if (disabled || state[i] === v) return;
    const next = state.slice();
    next[i] = v;
    onChange(next, { cell: i });
  };

  const moveTo = (i: number) => {
    setFocus(i);
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-cell="${i}"]`)?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const r = Math.floor(i / n);
    const c = i % n;
    const k = e.key;
    if (k === 'ArrowRight') moveTo(r * n + Math.min(n - 1, c + 1));
    else if (k === 'ArrowLeft') moveTo(r * n + Math.max(0, c - 1));
    else if (k === 'ArrowDown') moveTo(Math.min(n - 1, r + 1) * n + c);
    else if (k === 'ArrowUp') moveTo(Math.max(0, r - 1) * n + c);
    else if (k === 'Enter' || k === ' ') setValue(i, applyMode(state[i] ?? 0, mode));
    else if (k === 'f' || k === 'F') setValue(i, applyMode(state[i] ?? 0, 'fill'));
    else if (k === 'x' || k === 'X') setValue(i, applyMode(state[i] ?? 0, 'mark'));
    else if (k === 'Backspace' || k === 'Delete') setValue(i, 0);
    else return;
    e.preventDefault();
  };

  const clueText = (clue: readonly number[]) => (clue.length === 0 ? [0] : clue);
  const idx = Array.from({ length: n }, (_, k) => k);
  // Vạch đậm mỗi 5 ô giúp đếm nhanh
  const thickRight = (c: number) => (c + 1) % 5 === 0 && c < n - 1;
  const thickBottom = (r: number) => (r + 1) % 5 === 0 && r < n - 1;

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div role="radiogroup" aria-label="Chế độ chạm" className="flex gap-1 rounded-lg bg-quest-canvas p-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            title={m.hint}
            onClick={() => setMode(m.id)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              mode === m.id ? 'bg-brand-500 text-white' : 'text-quest-muted hover:bg-quest-tint'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div
        className={`grid w-full max-w-md rounded-xl border-2 bg-quest-canvas p-1.5 transition-colors ${solved ? 'border-pine-400' : 'border-brand-500/25'}`}
        style={{ gridTemplateColumns: `auto repeat(${n}, minmax(0, 1fr))` }}
      >
        {/* Góc trống + gợi ý cột */}
        <div aria-hidden />
        {idx.map((c) => (
          <div
            key={`cc${c}`}
            aria-label={`Cột ${c + 1}: ${clueText(cols[c] ?? []).join(' ')}${status.cols[c] ? ', đã khớp' : ''}`}
            className={`flex flex-col items-center justify-end pb-1 font-mono leading-tight ${small ? 'text-[9px]' : 'text-[11px]'} ${
              status.cols[c] ? 'text-quest-muted line-through' : 'text-quest-ink'
            }`}
          >
            {clueText(cols[c] ?? []).map((v, k) => (
              <span key={k}>{v}</span>
            ))}
          </div>
        ))}

        <div ref={gridRef} role="grid" aria-label={`Ảnh dữ liệu ${n}×${n}`} aria-disabled={disabled || undefined} className="contents">
          {idx.map((r) => (
            <div key={`r${r}`} role="row" className="contents">
              <div
                role="rowheader"
                aria-label={`Hàng ${r + 1}: ${clueText(rows[r] ?? []).join(' ')}${status.rows[r] ? ', đã khớp' : ''}`}
                className={`flex items-center justify-end pr-1.5 font-mono ${small ? 'gap-0.5 text-[9px]' : 'gap-1 text-[11px]'} ${
                  status.rows[r] ? 'text-quest-muted line-through' : 'text-quest-ink'
                }`}
              >
                {clueText(rows[r] ?? []).map((v, k) => (
                  <span key={k}>{v}</span>
                ))}
              </div>
              {idx.map((c) => {
                const i = r * n + c;
                const v = state[i] ?? 0;
                const valueText = v === 1 ? 'đã tô' : v === 2 ? 'đánh dấu trống' : 'chưa xác định';
                return (
                  <button
                    key={i}
                    type="button"
                    role="gridcell"
                    data-cell={i}
                    tabIndex={i === focus ? 0 : -1}
                    aria-label={`Hàng ${r + 1}, cột ${c + 1}: ${valueText}`}
                    aria-disabled={disabled || undefined}
                    onClick={() => setValue(i, applyMode(v, mode))}
                    onFocus={() => setFocus(i)}
                    onKeyDown={(e) => onKey(e, i)}
                    className={`relative aspect-square min-w-0 select-none touch-manipulation border-quest-line focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      thickRight(c) ? 'border-r-2 border-r-brand-500/40' : 'border-r'
                    } ${thickBottom(r) ? 'border-b-2 border-b-brand-500/40' : 'border-b'} ${c === 0 ? 'border-l' : ''} ${r === 0 ? 'border-t' : ''} ${
                      v === 1 ? (solved ? 'bg-pine-400' : 'bg-brand-400') : 'bg-brand-100'
                    } ${disabled ? 'cursor-default' : 'cursor-pointer hover:brightness-125'} ${reducedMotion ? '' : 'transition-colors duration-100'}`}
                  >
                    {v === 2 && (
                      <svg viewBox="0 0 10 10" className="absolute inset-[22%] h-[56%] w-[56%]" aria-hidden>
                        <path d="M1 1l8 8M9 1l-8 8" stroke="var(--color-quest-muted)" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-quest-muted">Phím: mũi tên di chuyển · Enter/Space theo chế độ · F tô · X đánh dấu · Xóa để bỏ</p>
    </div>
  );
}
