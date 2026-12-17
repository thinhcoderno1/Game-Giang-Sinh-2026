'use client';
import { memo, useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { E, N, S, W, evaluate, fromPublicTiles, shapeOf, type PublicTile } from '@/lib/game/engine';
import type { CircuitPublic } from '@/lib/game/engines';
import type { BoardProps } from './types';

const ARM: Record<number, [number, number]> = { [N]: [50, 0], [E]: [100, 50], [S]: [50, 100], [W]: [0, 50] };
const SHAPE_VI: Record<string, string> = { end: 'đầu cuối', straight: 'đường thẳng', corner: 'đường góc', tee: 'nhánh chữ T', cross: 'giao chữ thập', none: 'trống' };
const arms = (mask: number) => [N, E, S, W].filter((d) => mask & d);
const mod4 = (x: number) => ((x % 4) + 4) % 4;

interface TileProps {
  tile: PublicTile;
  /** số lần xoay tích lũy để hoạt ảnh luôn quay đúng chiều (mod 4 = state) */
  turns: number;
  powered: boolean;
  openDirs: number[];
  index: number;
  size: number;
  focusable: boolean;
  disabled: boolean;
  reducedMotion: boolean;
  onActivate: (i: number, ccw: boolean) => void;
  onKey: (e: KeyboardEvent<HTMLButtonElement>, i: number) => void;
  onFocus: (i: number) => void;
}

const TileView = memo(function TileView({ tile, turns, powered, openDirs, index, size, focusable, disabled, reducedMotion, onActivate, onKey, onFocus }: TileProps) {
  const row = Math.floor(index / size) + 1;
  const col = (index % size) + 1;
  const active = tile.k === 'S' || tile.k === 'T' || tile.k === 'P';
  const rotatable = tile.k === 'P' && !tile.l;
  const kindLabel = tile.k === 'S' ? 'nguồn điện' : tile.k === 'T' ? 'máy chủ đích' : tile.k === 'B' ? 'tường lửa' : tile.k === 'E' ? 'ô trống' : `cáp ${SHAPE_VI[shapeOf(tile.m)]}`;
  const label = `Hàng ${row}, cột ${col}: ${kindLabel}${active ? (powered ? ', có tín hiệu' : ', chưa có tín hiệu') : ''}${tile.l && tile.k === 'P' ? ', khóa hướng' : ''}`;
  const stroke = powered ? 'var(--color-signal)' : '#4558a4';

  return (
    <button
      type="button"
      role="gridcell"
      data-cell={index}
      tabIndex={focusable ? 0 : -1}
      aria-label={label}
      aria-disabled={!rotatable || disabled || undefined}
      onClick={() => rotatable && !disabled && onActivate(index, false)}
      onContextMenu={(e) => {
        e.preventDefault();
        if (rotatable && !disabled) onActivate(index, true);
      }}
      onKeyDown={(e) => onKey(e, index)}
      onFocus={() => onFocus(index)}
      className={`relative aspect-square min-w-0 select-none touch-manipulation focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400 ${
        tile.k === 'B' ? 'bg-noel-600/15' : tile.l && tile.k === 'P' ? 'bg-night-700/70' : 'bg-night-800'
      } ${rotatable && !disabled ? 'cursor-pointer hover:bg-night-700' : 'cursor-default'}`}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        {tile.k === 'B' && (
          <g>
            <rect x="16" y="16" width="68" height="68" rx="8" fill="#5a1720" stroke="#a91029" strokeWidth="3" />
            <path d="M16 39h68M16 61h68M40 16v23M62 39v22M38 61v23" stroke="#2c0a10" strokeWidth="4" />
          </g>
        )}
        {tile.k === 'E' && <circle cx="50" cy="50" r="2.5" fill="#1d3591" />}
        {active && (
          <g style={{ transform: `rotate(${turns * 90}deg)`, transformOrigin: '50px 50px', transition: reducedMotion ? undefined : 'transform 160ms cubic-bezier(.3,.7,.4,1)' }}>
            {arms(tile.m).map((d) => (
              <line key={`s${d}`} x1="50" y1="50" x2={ARM[d]![0]} y2={ARM[d]![1]} stroke="#050a14" strokeWidth="26" />
            ))}
            {arms(tile.m).map((d) => (
              <line key={`c${d}`} x1="50" y1="50" x2={ARM[d]![0]} y2={ARM[d]![1]} stroke={stroke} strokeWidth="14" />
            ))}
            {powered &&
              !reducedMotion &&
              arms(tile.m).map((d) => (
                <line key={`f${d}`} x1="50" y1="50" x2={ARM[d]![0]} y2={ARM[d]![1]} stroke="#e9fbff" strokeWidth="4" strokeDasharray="6 18" className="animate-signal" />
              ))}
            {tile.k === 'P' && <circle cx="50" cy="50" r={shapeOf(tile.m) === 'end' ? 15 : 10} fill={stroke} stroke="#050a14" strokeWidth="4" />}
          </g>
        )}
        {tile.k === 'S' && (
          <g>
            <rect x="24" y="22" width="52" height="56" rx="10" fill="#ffc247" stroke="#8a5a00" strokeWidth="4" />
            <path d="M53 30 42 52h9l-4 18 13-24h-9z" fill="#070d1a" />
          </g>
        )}
        {tile.k === 'T' && (
          <g>
            <rect x="25" y="24" width="50" height="52" rx="8" fill={powered ? '#17633d' : '#0a1d4f'} stroke={powered ? '#7fe0a8' : '#4558a4'} strokeWidth="4" />
            <rect x="33" y="33" width="34" height="7" rx="2" fill={powered ? '#7fe0a8' : '#1d3591'} />
            <rect x="33" y="46" width="34" height="7" rx="2" fill={powered ? '#7fe0a8' : '#1d3591'} />
            <circle cx="40" cy="64" r="4" fill={powered ? '#5fb6ff' : '#1d3591'} className={powered && !reducedMotion ? 'animate-glow' : undefined} />
            <circle cx="52" cy="64" r="4" fill={powered ? '#ffc247' : '#1d3591'} />
            <circle cx="64" cy="64" r="4" fill={powered ? '#ed6271' : '#1d3591'} />
          </g>
        )}
        {openDirs.map((d) => {
          const [x, y] = ARM[d]!;
          return <circle key={`o${d}`} cx={50 + (x - 50) * 0.86} cy={50 + (y - 50) * 0.86} r="9" fill="#ed6271" stroke="#050a14" strokeWidth="3" />;
        })}
        {tile.l === 1 && tile.k === 'P' && (
          <g opacity="0.8">
            <rect x="74" y="76" width="16" height="13" rx="2" fill="#8d9bd0" />
            <path d="M77 77v-4a5 5 0 0 1 10 0v4" stroke="#8d9bd0" strokeWidth="3" fill="none" />
          </g>
        )}
      </svg>
    </button>
  );
});

/**
 * Bảng "Nối mạch máy chủ" (engine circuit). state[i] = số lần xoay 0..3 của ô i. Ô khóa (l=1) không xoay được.
 * Biến thể "dark" (showOpenPorts=false): KHÔNG vẽ chấm cổng hở. Đánh giá trực quan dùng `evaluate` dùng chung — server vẫn là bên chấm.
 */
export function CircuitBoard({ publicData, state, onChange, disabled, reducedMotion, solved }: BoardProps<CircuitPublic>) {
  const { size, tiles, showOpenPorts } = publicData;
  const layout = useMemo(() => fromPublicTiles(size, tiles), [size, tiles]);
  const ev = useMemo(() => evaluate(layout, state), [layout, state]);
  const [ccwMode, setCcwMode] = useState(false);
  // Số vòng xoay tích lũy cho hoạt ảnh — chỉ cập nhật trong handler; nếu state thay đổi từ ngoài (chơi lại, khôi phục) thì dùng state trực tiếp
  const [turns, setTurns] = useState<number[]>(() => state.slice());
  const [focus, setFocus] = useState(() => Math.max(0, tiles.findIndex((t) => t.k === 'P' && !t.l)));
  const gridRef = useRef<HTMLDivElement>(null);

  const openByIndex = useMemo(() => {
    const m = new Map<number, number[]>();
    if (!showOpenPorts || solved) return m;
    for (const p of ev.openPorts) m.set(p.index, [...(m.get(p.index) ?? []), p.dir]);
    return m;
  }, [ev.openPorts, showOpenPorts, solved]);

  const rotate = useCallback(
    (i: number, ccw: boolean) => {
      const t = tiles[i];
      if (disabled || !t || t.k !== 'P' || t.l) return;
      const dir = (ccwMode ? !ccw : ccw) ? -1 : 1;
      const next = state.slice();
      next[i] = mod4((next[i] ?? 0) + dir);
      setTurns((prev) => {
        const out = prev.length === state.length ? prev.slice() : state.slice();
        const base = mod4(out[i] ?? 0) === (state[i] ?? 0) ? (out[i] ?? 0) : (state[i] ?? 0);
        out[i] = base + dir;
        return out;
      });
      onChange(next, { cell: i });
    },
    [tiles, disabled, ccwMode, state, onChange],
  );

  const onKey = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
      const r = Math.floor(i / size);
      const c = i % size;
      let next = -1;
      if (e.key === 'ArrowRight') next = r * size + Math.min(size - 1, c + 1);
      else if (e.key === 'ArrowLeft') next = r * size + Math.max(0, c - 1);
      else if (e.key === 'ArrowDown') next = Math.min(size - 1, r + 1) * size + c;
      else if (e.key === 'ArrowUp') next = Math.max(0, r - 1) * size + c;
      else if (e.key === 'q' || e.key === 'Q' || (e.key === 'Enter' && e.shiftKey)) {
        e.preventDefault();
        rotate(i, true);
        return;
      }
      if (next >= 0) {
        e.preventDefault();
        setFocus(next);
        gridRef.current?.querySelector<HTMLButtonElement>(`[data-cell="${next}"]`)?.focus();
      }
    },
    [size, rotate],
  );

  const shown = (i: number) => {
    const t = turns[i];
    const s = state[i] ?? 0;
    return t !== undefined && mod4(t) === s ? t : s;
  };
  const rows = Array.from({ length: size }, (_, r) => r);

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <p className="text-xs text-fog" aria-live="polite">
        {solved ? 'Toàn bộ máy chủ đã có tín hiệu.' : `${ev.connectedSinks}/${ev.totalSinks} máy chủ có tín hiệu${showOpenPorts ? ` · ${ev.openPorts.length} cổng hở` : ' · chế độ bóng tối'}`}
      </p>
      <div
        ref={gridRef}
        role="grid"
        aria-label={`Bảng mạch ${size}×${size}`}
        aria-disabled={disabled || undefined}
        className={`grid w-full gap-px overflow-hidden rounded-xl border-2 bg-night-950 p-px transition-colors ${solved ? 'border-pine-400' : 'border-signal/25'}`}
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      >
        {rows.map((r) => (
          <div key={r} role="row" className="contents">
            {rows.map((c) => {
              const i = r * size + c;
              return (
                <TileView
                  key={i}
                  tile={tiles[i]!}
                  turns={shown(i)}
                  powered={ev.powered[i] ?? false}
                  openDirs={openByIndex.get(i) ?? []}
                  index={i}
                  size={size}
                  focusable={i === focus}
                  disabled={disabled}
                  reducedMotion={reducedMotion}
                  onActivate={rotate}
                  onKey={onKey}
                  onFocus={setFocus}
                />
              );
            })}
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-ghost !min-h-10 text-sm" onClick={() => setCcwMode((v) => !v)} aria-pressed={ccwMode} disabled={disabled}>
        {ccwMode ? <RotateCcw size={16} aria-hidden /> : <RotateCw size={16} aria-hidden />} {ccwMode ? 'Chạm: xoay ngược chiều' : 'Chạm: xoay theo chiều kim đồng hồ'}
      </button>
    </div>
  );
}
