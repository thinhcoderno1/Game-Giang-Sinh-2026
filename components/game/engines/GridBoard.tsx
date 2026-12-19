'use client';
import { Fragment, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { gridConflicts, gridMaxValue, type GridPublic } from '@/lib/game/engines/grid';
import type { BoardProps } from './types';

const VARIANT_LABEL: Record<GridPublic['variant'], string> = {
  binary: 'Bảng cân bằng bit',
  latin: 'Bảng phân bổ tài nguyên',
  futoshiki: 'Bảng sắp xếp tải máy chủ',
};

/** Bảng lưới điền số (binary 0/1 · latin 1..N · futoshiki 1..N + dấu so sánh). */
export function GridBoard({ publicData, state, onChange, disabled, reducedMotion, solved }: BoardProps<GridPublic>) {
  const { size: n, variant, givens } = publicData;
  const max = gridMaxValue(publicData);
  const isFuto = variant === 'futoshiki';
  const [focus, setFocus] = useState(() => Math.max(0, givens.findIndex((g) => g === 0)));
  const gridRef = useRef<HTMLDivElement>(null);
  const conflicts = useMemo(() => gridConflicts(publicData, state), [publicData, state]);

  // Dấu so sánh theo cặp ô kề: key "i-h" (giữa i và i+1) hoặc "i-v" (giữa i và i+n); giá trị = ký hiệu + vi phạm?
  const signs = useMemo(() => {
    const m = new Map<string, { sym: string; label: string; bad: boolean }>();
    (publicData.relations ?? []).forEach((r, ri) => {
      const lo = Math.min(r.a, r.b);
      const hi = Math.max(r.a, r.b);
      const horizontal = hi - lo === 1;
      const aFirst = r.a === lo;
      const sym = horizontal ? (aFirst ? '<' : '>') : aFirst ? '∧' : '∨';
      const label = horizontal ? (aFirst ? 'nhỏ hơn ô bên phải' : 'lớn hơn ô bên phải') : aFirst ? 'nhỏ hơn ô bên dưới' : 'lớn hơn ô bên dưới';
      m.set(`${lo}-${horizontal ? 'h' : 'v'}`, { sym, label, bad: conflicts.relations.has(ri) });
    });
    return m;
  }, [publicData.relations, conflicts]);

  const display = (v: number) => (v === 0 ? '' : variant === 'binary' ? String(v - 1) : String(v));

  const setValue = (i: number, v: number) => {
    if (disabled || givens[i] !== 0 || state[i] === v) return;
    const next = state.slice();
    next[i] = v;
    onChange(next, { cell: i });
  };
  const cycle = (i: number) => setValue(i, ((state[i] ?? 0) + 1) % (max + 1));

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
    else if (k === 'Enter' || k === ' ') cycle(i);
    else if (k === 'Backspace' || k === 'Delete') setValue(i, 0);
    else if (/^[0-9]$/.test(k)) {
      const d = Number(k);
      if (variant === 'binary') {
        if (d <= 1) setValue(i, d + 1);
      } else if (d === 0) setValue(i, 0);
      else if (d <= max) setValue(i, d);
    } else return;
    e.preventDefault();
  };

  const SIGN = 14; // px giữa các ô futoshiki
  const colTemplate = isFuto ? [...Array.from({ length: n - 1 }, () => `minmax(0,1fr) ${SIGN}px`), 'minmax(0,1fr)'].join(' ') : `repeat(${n}, minmax(0, 1fr))`;

  const cellButton = (i: number): ReactNode => {
    const r = Math.floor(i / n);
    const c = i % n;
    const v = state[i] ?? 0;
    const given = givens[i] !== 0;
    const bad = conflicts.cells.has(i);
    const valueText = v === 0 ? 'trống' : variant === 'binary' ? `bit ${v - 1}` : `số ${v}`;
    return (
      <button
        key={`c${i}`}
        type="button"
        role="gridcell"
        data-cell={i}
        tabIndex={i === focus ? 0 : -1}
        aria-label={`Hàng ${r + 1}, cột ${c + 1}: ${valueText}${given ? ', ô gợi ý cố định' : ''}${bad ? ', đang vi phạm luật' : ''}`}
        aria-readonly={given || undefined}
        aria-disabled={disabled || undefined}
        aria-invalid={bad || undefined}
        onClick={() => cycle(i)}
        onFocus={() => setFocus(i)}
        onKeyDown={(e) => onKey(e, i)}
        className={`flex aspect-square min-w-0 select-none touch-manipulation items-center justify-center rounded-lg border font-mono text-lg font-bold sm:text-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          reducedMotion ? '' : 'transition-colors duration-150'
        } ${
          solved
            ? 'border-pine-400 bg-pine-300/25 text-pine-600'
            : given
              ? 'border-quest-line bg-quest-tint text-quest-ink'
              : bad
                ? 'border-noel-400 bg-noel-400/10 text-noel-600'
                : 'border-brand-500/20 bg-brand-100 text-brand-600'
        } ${given || disabled ? 'cursor-default' : 'cursor-pointer hover:bg-quest-tint'}`}
      >
        {given && !solved ? <span className="underline decoration-quest-muted/60 underline-offset-4">{display(v)}</span> : display(v)}
      </button>
    );
  };

  const signSlot = (key: string, s: { sym: string; label: string; bad: boolean } | undefined) => (
    <div key={key} role="presentation" className="flex items-center justify-center">
      {s && (
        <span className={`text-xs font-bold leading-none ${s.bad ? 'text-noel-600' : 'text-quest-amber'}`} title={s.label}>
          {s.sym}
        </span>
      )}
    </div>
  );

  const rows = Array.from({ length: n }, (_, r) => r);

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div
        ref={gridRef}
        role="grid"
        aria-label={`${VARIANT_LABEL[variant]} ${n}×${n}`}
        aria-disabled={disabled || undefined}
        className={`grid w-full gap-1 rounded-xl border-2 bg-quest-canvas p-2 transition-colors ${n >= 8 ? 'max-w-sm' : 'max-w-md'} ${
          solved ? 'border-pine-400' : 'border-brand-500/25'
        }`}
        style={{ gridTemplateColumns: colTemplate }}
      >
        {rows.map((r) => (
          <Fragment key={r}>
            <div role="row" className="contents">
              {rows.map((c) => {
                const i = r * n + c;
                if (!isFuto || c === n - 1) return cellButton(i);
                return (
                  <Fragment key={`f${i}`}>
                    {cellButton(i)}
                    {signSlot(`h${i}`, signs.get(`${i}-h`))}
                  </Fragment>
                );
              })}
            </div>
            {isFuto && r < n - 1 && (
              <div role="presentation" className="contents">
                {rows.map((c) => {
                  const i = r * n + c;
                  return (
                    <Fragment key={`v${i}`}>
                      <div className="h-3.5">{signSlot(`vs${i}`, signs.get(`${i}-v`))}</div>
                      {c < n - 1 && <div aria-hidden />}
                    </Fragment>
                  );
                })}
              </div>
            )}
          </Fragment>
        ))}
      </div>
      {isFuto && (publicData.relations?.length ?? 0) > 0 && (
        <p className="sr-only">
          Dấu so sánh:{' '}
          {(publicData.relations ?? [])
            .map((rel) => `ô hàng ${Math.floor(rel.a / n) + 1} cột ${(rel.a % n) + 1} nhỏ hơn ô hàng ${Math.floor(rel.b / n) + 1} cột ${(rel.b % n) + 1}`)
            .join('; ')}
        </p>
      )}
    </div>
  );
}
