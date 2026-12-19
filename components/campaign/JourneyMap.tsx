'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Check, Clock, Lock, Play, Server, Snowflake, TreePine, Vault, X } from 'lucide-react';
import { POINTS } from '@/lib/campaign/definition';
import type { ChallengeSummary, LevelSummary } from '@/lib/services/challenges';
import { Dato } from '@/components/brand/Dato';
import { ENGINE_META, fmtDuration } from '@/components/game/engineMeta';
import { howTo } from '@/components/game/HowTo';

/** Vị trí ngang (tỉ lệ) của 8 nút màn dọc theo con đường — zigzag để chừa chỗ cho nhãn và DATO */
const XS = [0.3, 0.7, 0.32, 0.68, 0.3, 0.7, 0.32, 0.68];
const ROW = 132;
const TOP = 92;
const VAULT_GAP = 120;

const DIFF_CLASS: Record<string, string> = { 'Dễ': 'is-d1', 'Trung bình': 'is-d2', 'Thử thách': 'is-d4' };

export interface MapProps {
  levels: LevelSummary[];
  /** minigame tiếp theo của lượt (null khi chưa có lượt hoặc đã xong 8/8) */
  next: { level: number; stage: number } | null;
  hasRun: boolean;
  finalEligible: boolean;
  runId: string | null;
  onOpenLevel: (level: number) => void;
}

function nodeY(i: number) {
  return TOP + i * ROW;
}

/** Bản đồ hành trình 8 màn: con đường xuyên Xưởng quà → Data Center → Kho quà cuối. */
export function JourneyMap({ levels, next, hasRun, finalEligible, runId, onOpenLevel }: MapProps) {
  const n = levels.length;
  const height = nodeY(n - 1) + VAULT_GAP + 96;
  const pts = levels.map((_, i) => ({ x: (XS[i] ?? 0.5) * 100, y: nodeY(i) }));
  const vault = { x: 50, y: nodeY(n - 1) + VAULT_GAP };
  const all = [...pts, vault];
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const mid = (a.y + b.y) / 2;
    const corner = Math.sign(b.x - a.x) * 4;
    return `V ${mid - 16} L ${a.x + corner} ${mid} H ${b.x - corner} L ${b.x} ${mid + 16} V ${b.y}`;
  };
  const fullPath = `M ${all[0]!.x} ${all[0]!.y - 60} L ${all[0]!.x} ${all[0]!.y} ` + all.slice(1).map((p, i) => seg(all[i]!, p)).join(' ');
  // Đoạn đường đã đi: tới màn hiện tại (hoặc tới kho quà khi xong cả 8 màn)
  const doneLevels = levels.filter((l) => l.status === 'COMPLETED').length;
  const reach = hasRun ? Math.min(doneLevels, n) : -1;
  const progressPath =
    reach < 0 ? '' : `M ${all[0]!.x} ${all[0]!.y - 60} L ${all[0]!.x} ${all[0]!.y} ` + all.slice(1, reach + 1).map((p, i) => seg(all[i]!, p)).join(' ');
  const currentLevel = hasRun ? (next?.level ?? null) : 1;

  return (
    <div className="g-map" style={{ height }}>
      <svg className="g-map-path" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden>
        <path d={fullPath} className="g-road-base" vectorEffect="non-scaling-stroke" />
        <path d={fullPath} className="g-road-dash" vectorEffect="non-scaling-stroke" />
        {progressPath && <path d={progressPath} className="g-road-done" vectorEffect="non-scaling-stroke" />}
      </svg>

      {/* Khu vực */}
      <div className="g-zone" style={{ top: 18 }}>
        <TreePine size={14} aria-hidden /> Khu A · Xưởng quà Giáng sinh
      </div>
      <div className="g-zone" style={{ top: nodeY(4) - ROW / 2 }}>
        <Server size={14} aria-hidden /> Khu B · Data Center
      </div>

      {/* Trang trí: cây thông & tủ máy chủ ở lề, giữa các hàng */}
      {levels.slice(0, n - 1).map((_, i) => {
        const Icon = i < 3 ? TreePine : i === 3 ? Snowflake : Server;
        return (
          <span key={`d${i}`} className="g-deco" style={{ top: nodeY(i) + ROW / 2, left: XS[i]! < 0.5 ? '91%' : '9%' }} aria-hidden>
            <Icon size={i % 2 ? 22 : 18} />
          </span>
        );
      })}

      <ol className="contents">
        {levels.map((l, i) => {
          const p = pts[i]!;
          const labelRight = p.x < 50;
          const isCurrent = currentLevel === l.level && l.status !== 'COMPLETED';
          const locked = !hasRun || l.status === 'LOCKED';
          const state = l.status === 'COMPLETED' ? 'is-done' : isCurrent && hasRun ? 'is-current' : locked ? 'is-locked' : 'is-open';
          const reason = !hasRun ? (l.level === 1 ? 'Bắt đầu lượt chơi để mở' : `Hoàn thành màn ${l.level - 1} để mở`) : l.status === 'LOCKED' ? `Hoàn thành màn ${l.level - 1} để mở` : null;
          const statusText = l.status === 'COMPLETED' ? 'đã hoàn thành' : reason ? `đang khóa — ${reason}` : 'sẵn sàng';
          return (
            <li key={l.level} className="contents">
              <button
                type="button"
                className={`g-node ${state}`}
                style={{ left: `${p.x}%`, top: p.y }}
                onClick={() => onOpenLevel(l.level)}
                aria-label={`Màn ${l.level}: ${l.name}, ${l.difficulty}, ${statusText}`}
              >
                <span className="g-node-core">
                  {l.status === 'COMPLETED' ? <Check size={26} strokeWidth={3} aria-hidden /> : locked ? <Lock size={20} aria-hidden /> : <span className="g-node-num">{l.level}</span>}
                </span>
                <span className="g-node-pips" aria-hidden>
                  {l.challenges.map((c) => (
                    <span key={c.stage} className={c.status === 'COMPLETED' ? 'is-done' : next && next.level === l.level && next.stage === c.stage && hasRun ? 'is-current' : ''} />
                  ))}
                </span>
              </button>
              <div className={`g-node-label ${labelRight ? 'is-right' : 'is-left'} ${state}`} style={{
                  top: p.y,
                  [labelRight ? 'left' : 'right']: `calc(${labelRight ? p.x : 100 - p.x}% + 46px)`,
                  maxWidth: `calc(${labelRight ? 100 - p.x : p.x}% - 54px)`,
                }}
                aria-hidden
              >
                <span className="g-node-kicker">
                  Màn {l.level} · <span className={`g-diff ${DIFF_CLASS[l.difficulty] ?? ''}`}>{l.difficulty}</span>
                </span>
                <span className="g-node-name">{l.name}</span>
                <span className="g-node-sub">
                  {reason ? (
                    <>
                      <Lock size={11} aria-hidden /> {reason}
                    </>
                  ) : (
                    <>
                      <Clock size={11} aria-hidden /> {l.targetMinutes[0]}–{l.targetMinutes[1]} phút
                    </>
                  )}
                </span>
              </div>
              {isCurrent && (
                <span className="g-map-dato" style={{ top: p.y, [labelRight ? 'right' : 'left']: `calc(${labelRight ? 100 - p.x : p.x}% + 38px)` }} aria-hidden>
                  <Dato kind="happy" pose={labelRight ? 'point' : 'pointL'} size={66} glow={false} animate={false} label="" />
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {/* Kho quà cuối */}
      {finalEligible && runId ? (
        <Link href={`/game/${runId}/treasure`} className="g-vault is-open" style={{ left: `${vault.x}%`, top: vault.y }} aria-label="Mở kho quà cuối">
          <Vault size={30} aria-hidden />
          <span className="g-vault-label">Kho quà cuối · Đã mở khóa</span>
        </Link>
      ) : (
        <div className="g-vault" style={{ left: `${vault.x}%`, top: vault.y }} role="img" aria-label={`Kho quà cuối — cần ${POINTS.finalThreshold} điểm và ${POINTS.totalChallenges}/${POINTS.totalChallenges} màn`}>
          <Vault size={30} aria-hidden />
          <span className="g-vault-label">
            Kho quà cuối · cần {POINTS.finalThreshold} điểm & {POINTS.totalChallenges}/{POINTS.totalChallenges} màn
          </span>
        </div>
      )}
    </div>
  );
}

/** Bảng chi tiết một màn (bottom sheet trên mobile): minigame của màn với trạng thái, luật rút gọn, thời gian tốt nhất */
export function LevelSheet({ level, runId, canPlay, blockedReason, onClose }: { level: LevelSummary; runId: string | null; canPlay: boolean; blockedReason: string | null; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeFn = useRef(onClose);
  useEffect(() => {
    closeFn.current = onClose;
  });
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFn.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, []);

  const levelLocked = !runId || level.status === 'LOCKED';
  const rowAction = (c: ChallengeSummary) => {
    const href = runId ? `/game/${runId}/${c.level}/${c.stage}` : '#';
    if (!runId) return <span className="text-xs text-quest-muted">Bắt đầu lượt chơi để mở</span>;
    if (c.status === 'LOCKED')
      return (
        <span className="flex items-center gap-1 text-xs text-quest-muted">
          <Lock size={12} aria-hidden /> {levelLocked ? `Hoàn thành màn ${level.level - 1} để mở` : `Hoàn thành màn ${level.level - 1} trước`}
        </span>
      );
    if (c.status === 'COMPLETED')
      return (
        <Link href={href} className="btn btn-secondary !min-h-11 !px-4 text-sm">
          Xem lại
        </Link>
      );
    if (!canPlay) return <span className="text-xs text-quest-muted">{blockedReason}</span>;
    return (
      <Link href={href} className="btn btn-primary !min-h-11 !px-5 text-sm">
        <Play size={16} aria-hidden /> {c.status === 'IN_PROGRESS' ? 'Tiếp tục' : 'Chơi'}
      </Link>
    );
  };

  return (
    <div className="g-modal-backdrop g-modal-backdrop--sheet" role="presentation" onClick={onClose}>
      <div className="g-sheet rack" role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="rack-label">
              Màn {level.level} · <span className={`g-diff ${DIFF_CLASS[level.difficulty] ?? ''}`}>{level.difficulty}</span>
            </p>
            <h2 id="sheet-title" className="mt-1 text-xl font-extrabold">
              {level.name}
            </h2>
          </div>
          <button ref={closeRef} type="button" className="btn btn-ghost !min-h-11 !px-3" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 text-sm text-quest-muted">{level.story}</p>
        <p className="mt-1 text-xs text-quest-muted">
          Thời gian tham khảo: {level.targetMinutes[0]}–{level.targetMinutes[1]} phút
        </p>
        {levelLocked && runId && (
          <p className="mt-3 flex items-center gap-2 rounded-xl border border-quest-line bg-quest-canvas p-3 text-sm">
            <Lock size={16} className="text-quest-muted" aria-hidden /> Hoàn thành màn {level.level - 1} để mở màn này.
          </p>
        )}
        <ol className="mt-4 space-y-2">
          {level.challenges.map((c) => {
            const meta = ENGINE_META[c.engine];
            return (
              <li key={c.stage} className={`g-mini ${c.status === 'COMPLETED' ? 'is-done' : c.status === 'LOCKED' || !runId ? 'is-locked' : 'is-open'}`}>
                <span className="g-mini-icon" aria-hidden>
                  {c.status === 'COMPLETED' ? <Check size={20} strokeWidth={3} /> : <meta.icon size={20} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-quest-muted">
                    Minigame {c.stage} · {meta.label} {c.size}×{c.size}
                  </p>
                  <p className="font-bold">{c.name}</p>
                  <p className="text-xs text-quest-muted">{howTo(c.engine, c.variant).goal}</p>
                  {c.status === 'COMPLETED' && c.solveMs !== null && <p className="mt-0.5 text-xs text-pine-600">Hoàn thành · {fmtDuration(c.solveMs)}</p>}
                  {c.status === 'IN_PROGRESS' && <p className="mt-0.5 text-xs text-quest-amber">Đang chơi dở — tiến độ đã lưu</p>}
                </div>
                <div className="shrink-0">{rowAction(c)}</div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
