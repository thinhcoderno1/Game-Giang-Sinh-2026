'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, BookOpen, CircleHelp, ChevronRight, CircleCheck, Cloud, CloudCheck, Map as MapIcon, RotateCcw, Send, Sparkles, Timer, Vault, WandSparkles, ZoomIn, ZoomOut } from 'lucide-react';
import { LEVELS, POINTS } from '@/lib/campaign/definition';
import type { CircuitPublic, GridPublic, LightsPublic, NonogramPublic } from '@/lib/game/engines';
import type { ChallengeView, SubmitResult } from '@/lib/services/challenges';
import { api, type ApiError } from '@/lib/client/api';
import { useReducedMotion } from '@/lib/client/hooks';
import { play, setMusicFocus } from '@/lib/client/sound';
import { Dato } from '@/components/brand/Dato';
import { useToast } from '@/components/ui/Toast';
import { useCaptchaGate } from './CaptchaGate';
import { ENGINE_META, VERIFY_GUIDE, controlsHelp, fmtDuration, isVerificationError } from './engineMeta';
import { HowToContent, HowToDialog, howTo, howToSeen, markHowToSeen } from './HowTo';
import { CircuitBoard } from './engines/CircuitBoard';
import { GridBoard } from './engines/GridBoard';
import { LightsBoard } from './engines/LightsBoard';
import { NonogramBoard } from './engines/NonogramBoard';

const AUTOSAVE_MS = 1200;
type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export interface ChallengePlayerProps {
  runId: string;
  level: number;
  stage: number;
  /** Tính ở server từ devToolsEnabled() — không bao giờ true trên production */
  devTools: boolean;
}

/**
 * Màn chơi một minigame. Client chỉ hiển thị + gửi state; SERVER chấm (submit) và cấp điểm.
 * - POST start khi mở (idempotent) → khôi phục state đã lưu sau khi tải lại trang.
 * - Tự lưu (debounce ~1,2s) + lưu khi ẩn tab/rời trang (keepalive).
 * - "Chơi lại" = reset cùng puzzle, KHÔNG tốn lượt.
 */
export function ChallengePlayer({ runId, level, stage, devTools }: ChallengePlayerProps) {
  const base = `/api/runs/${runId}/levels/${level}/${stage}`;
  const levelDef = LEVELS[level - 1];
  const toast = useToast();
  const reducedMotion = useReducedMotion();
  const { guard, gate } = useCaptchaGate();

  const [view, setView] = useState<ChallengeView | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [board, setBoard] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [save, setSave] = useState<SaveState>('idle');
  const [confirmReset, setConfirmReset] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [showHowTo, setShowHowTo] = useState(false);

  const latest = useRef<{ board: number[]; moves: number }>({ board: [], moves: 0 });
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Nhạc nền giảm âm lượng khi đang giải đố
  useEffect(() => {
    setMusicFocus(true);
    return () => setMusicFocus(false);
  }, []);

  // Bắt đầu / khôi phục minigame
  useEffect(() => {
    let alive = true;
    void guard(() => api<ChallengeView>(`${base}/start`, { method: 'POST' })).then((r) => {
      if (!alive) return;
      if (!r.ok) {
        setLoadError(r.error);
        return;
      }
      setView(r.data);
      setBoard(r.data.state);
      setCompleted(r.data.status === 'COMPLETED');
      latest.current = { board: r.data.state, moves: 0 };
      setNow(Date.now());
      // Lần đầu gặp loại minigame này → tự mở "Cách chơi" (bộ não lười đọc: đưa hướng dẫn tới tận mắt)
      if (r.data.status !== 'COMPLETED' && !howToSeen(r.data.engine, r.data.variant)) setShowHowTo(true);
    });
    return () => {
      alive = false;
    };
  }, [base, guard]);

  // Đồng hồ (chỉ để tham khảo — server tự tính thời gian giải)
  useEffect(() => {
    if (!view || completed) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [view, completed]);

  const flush = useCallback(
    async (keepalive: boolean) => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (!dirty.current) return;
      dirty.current = false;
      if (!keepalive) setSave('saving');
      const r = await api<{ saved: boolean }>(`${base}/progress`, { method: 'POST', body: { state: latest.current.board, moves: latest.current.moves }, keepalive });
      if (keepalive) return;
      if (r.ok) setSave('saved');
      else {
        dirty.current = true;
        setSave('error');
      }
    },
    [base],
  );

  // Lưu khi ẩn tab / rời trang / rời màn chơi
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') void flush(true);
    };
    const onHide = () => void flush(true);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
      void flush(true);
    };
  }, [flush]);

  const applyBoard = useCallback(
    (next: number[], countMove: boolean) => {
      const m = latest.current.moves + (countMove ? 1 : 0);
      latest.current = { board: next, moves: m };
      dirty.current = true;
      setBoard(next);
      setMoves(m);
      setFeedback(null);
      setActionError(null);
      setSave('pending');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(false), AUTOSAVE_MS);
    },
    [flush],
  );

  const onChange = useCallback(
    (next: number[], meta: { cell: number }) => {
      if (!view || completed) return;
      const engine = view.engine;
      if (engine === 'circuit') play('rotate');
      else if (engine === 'lights') play('toggle');
      else if (engine === 'nonogram') play(next[meta.cell] === 1 ? 'fill' : next[meta.cell] === 2 ? 'mark' : 'select');
      else play('select');
      applyBoard(next, true);
    },
    [view, completed, applyBoard],
  );

  const submit = async () => {
    if (!view || busy || completed) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    dirty.current = false;
    setBusy(true);
    setFeedback(null);
    setActionError(null);
    const r = await guard(() => api<SubmitResult>(`${base}/submit`, { method: 'POST', body: { state: latest.current.board, moves: latest.current.moves } }));
    setBusy(false);
    if (!r.ok) {
      dirty.current = true;
      setActionError(r.error);
      play('error');
      return;
    }
    if (!r.data.solved) {
      setSave('saved');
      setFeedback(r.data.feedback?.message ?? 'Chưa đúng. Hãy kiểm tra lại các luật và thử tiếp nhé.');
      play('error');
      return;
    }
    setCompleted(true);
    setResult(r.data);
    setSave('idle');
    play('solve');
    if (r.data.pointsAwarded > 0) setTimeout(() => play('points'), 380);
    if (r.data.levelCompleted) setTimeout(() => play('level'), 800);
    const ms = r.data.run?.newMilestones ?? [];
    ms.forEach((m, i) =>
      setTimeout(() => {
        play('milestone');
        toast(`Mở khóa mốc ${m.label}: ${m.name}`, 'success');
      }, 1200 + i * 700),
    );
  };

  const doReset = async () => {
    setConfirmReset(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    dirty.current = false;
    setBusy(true);
    const r = await api<{ saved: boolean; state: number[] }>(`${base}/progress`, { method: 'POST', body: { reset: true } });
    setBusy(false);
    if (!r.ok) return toast(r.error.message, 'error');
    latest.current = { board: r.data.state, moves: 0 };
    setBoard(r.data.state);
    setMoves(0);
    setFeedback(null);
    setActionError(null);
    setSave('saved');
    play('select');
  };

  const devSolve = async () => {
    const r = await api<{ state: number[] }>(`/api/dev/solve?runId=${runId}&level=${level}&stage=${stage}`);
    if (!r.ok) return toast(r.error.message, 'error');
    applyBoard(r.data.state, false);
  };

  // ------- Trạng thái tải / lỗi -------
  const header = (
    <nav aria-label="Vị trí" className="mb-3 flex flex-wrap items-center gap-1 text-sm text-mist">
      <Link href="/game" className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 hover:text-snow">
        <MapIcon size={16} aria-hidden /> Hành trình
      </Link>
      <ChevronRight size={14} aria-hidden className="text-fog" />
      <span>
        Màn {level} · {levelDef?.name}
      </span>
      <ChevronRight size={14} aria-hidden className="text-fog" />
      <span aria-current="page" className="font-semibold text-snow">
        Minigame {stage}/{POINTS.challengesPerLevel}
      </span>
    </nav>
  );

  if (loadError) {
    const verify = isVerificationError(loadError.code);
    return (
      <div className="mx-auto max-w-xl">
        {header}
        <section className="rack flex flex-col items-center p-6 text-center">
          <Dato kind={verify ? 'surprised' : 'sad'} pose={verify ? 'think' : 'sad'} size={120} />
          <h1 className="mt-3 text-xl font-bold">{verify ? 'Tài khoản cần xác thực' : 'Chưa thể mở minigame này'}</h1>
          <p className="mt-2 text-mist" role="alert">
            {loadError.message}
          </p>
          {verify && <p className="mt-2 text-sm text-mist">{VERIFY_GUIDE}</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/game" className="btn btn-primary">
              <MapIcon size={18} aria-hidden /> Về bản đồ hành trình
            </Link>
            {loadError.retryable && (
              <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
                Thử lại
              </button>
            )}
          </div>
        </section>
        {gate}
      </div>
    );
  }

  if (!view) {
    return (
      <div className="mx-auto max-w-xl">
        {header}
        <section className="rack flex flex-col items-center p-8 text-center" aria-busy="true">
          <Dato kind="loading" pose="think" size={110} />
          <p className="mt-3 text-mist" role="status">
            DATO đang chuẩn bị thử thách…
          </p>
        </section>
        {gate}
      </div>
    );
  }

  const meta = ENGINE_META[view.engine];
  const Icon = meta.icon;
  const elapsed = completed && view.solveMs !== null ? view.solveMs : now !== null ? now - Date.parse(view.startedAt) : 0;
  const bigBoard = view.engine === 'nonogram' && view.size >= 10;
  const boardMax = view.engine === 'circuit' ? (view.size <= 5 ? 440 : 600) : view.engine === 'nonogram' ? 560 : 480;
  const disabled = completed || busy;
  const boardProps = { state: board, onChange, disabled, reducedMotion, solved: completed };

  const boardEl =
    view.engine === 'circuit' ? (
      <CircuitBoard publicData={view.publicData as CircuitPublic} {...boardProps} />
    ) : view.engine === 'lights' ? (
      <LightsBoard publicData={view.publicData as LightsPublic} {...boardProps} />
    ) : view.engine === 'grid' ? (
      <GridBoard publicData={view.publicData as GridPublic} {...boardProps} />
    ) : (
      <NonogramBoard publicData={view.publicData as NonogramPublic} {...boardProps} />
    );

  const finished = result?.run && result.run.challengesCompleted >= POINTS.totalChallenges;
  const nextHref = result?.next ? `/game/${runId}/${result.next.level}/${result.next.stage}` : null;
  const revisitNext = stage < POINTS.challengesPerLevel ? { level, stage: stage + 1 } : level < LEVELS.length ? { level: level + 1, stage: 1 } : null;

  return (
    <div className="mx-auto w-full max-w-6xl">
      {header}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
        <div className="min-w-0">
          {/* HUD của minigame */}
          <div className="g-player-hud">
            <div className="flex min-w-0 items-center gap-3">
              <span className="g-engine-badge" aria-hidden>
                <Icon size={22} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-signal">
                  {meta.label} · {view.size}×{view.size}
                </p>
                <h1 className="truncate text-lg font-extrabold sm:text-xl">{view.name}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <span className="g-stat" title="Thời gian tham khảo — không ảnh hưởng điểm">
                <Timer size={15} aria-hidden /> <span className="tabular-nums">{fmtDuration(elapsed)}</span>
                <span className="sr-only">thời gian đã chơi</span>
              </span>
              <span className="g-stat" title="Số thao tác">
                <span className="tabular-nums">{moves}</span> <span className="text-fog">bước</span>
              </span>
              <SaveBadge save={save} completed={completed} />
            </div>
          </div>

          <div className="mt-3 flex items-start gap-2">
            <p className="flex-1 text-sm text-mist">
              <b className="text-snow">Mục tiêu:</b> {howTo(view.engine, view.variant).goal}
            </p>
            <button type="button" className="btn btn-ghost !min-h-9 shrink-0 text-sm" onClick={() => setShowHowTo(true)}>
              <CircleHelp size={16} aria-hidden /> Cách chơi
            </button>
          </div>

          <div className={`g-board-wrap mt-3 ${bigBoard && zoom ? 'g-board-wrap--zoom' : ''}`}>
            <div className="mx-auto w-full" style={{ maxWidth: bigBoard && zoom ? undefined : boardMax, minWidth: bigBoard && zoom ? view.size * 44 + 90 : undefined }}>
              {boardEl}
            </div>
          </div>
          {bigBoard && (
            <div className="mt-2 flex justify-center">
              <button type="button" className="btn btn-ghost !min-h-10 text-sm" onClick={() => setZoom((z) => !z)} aria-pressed={zoom}>
                {zoom ? <ZoomOut size={16} aria-hidden /> : <ZoomIn size={16} aria-hidden />} {zoom ? 'Thu nhỏ vừa màn hình' : 'Phóng to ô (cuộn ngang)'}
              </button>
            </div>
          )}

          {/* Kết quả kiểm tra (aria-live) */}
          <div aria-live="polite" className="mt-3 empty:hidden">
            {feedback && (
              <p className="g-feedback" role="status">
                <span className="font-bold">Chưa đúng: </span>
                {feedback}
              </p>
            )}
            {actionError && (
              <div className="g-feedback g-feedback--error" role="alert">
                <p>{actionError.message}</p>
                {isVerificationError(actionError.code) && <p className="mt-1 text-sm text-mist">{VERIFY_GUIDE}</p>}
              </div>
            )}
            {completed && !result && (
              <p className="g-feedback g-feedback--ok">
                <CircleCheck size={18} aria-hidden /> Bạn đã hoàn thành minigame này{view.solveMs !== null ? ` trong ${fmtDuration(view.solveMs)}` : ''}.
              </p>
            )}
          </div>

          {/* Thanh hành động */}
          <div className="g-actionbar">
            {!completed ? (
              <>
                <button type="button" className="btn btn-secondary" onClick={() => setConfirmReset(true)} disabled={busy}>
                  <RotateCcw size={18} aria-hidden /> Chơi lại
                </button>
                <button type="button" className="btn btn-primary btn-hero flex-1 sm:flex-none" onClick={submit} disabled={busy} aria-busy={busy}>
                  <Send size={18} aria-hidden /> {busy ? 'Đang kiểm tra…' : 'Kiểm tra'}
                </button>
              </>
            ) : (
              <>
                <Link href="/game" className="btn btn-secondary">
                  <MapIcon size={18} aria-hidden /> Bản đồ
                </Link>
                {revisitNext && (
                  <Link href={`/game/${runId}/${revisitNext.level}/${revisitNext.stage}`} className="btn btn-primary flex-1 sm:flex-none">
                    Minigame tiếp theo <ArrowRight size={18} aria-hidden />
                  </Link>
                )}
              </>
            )}
          </div>
        </div>

        <aside className="space-y-3">
          <section className="rack p-4">
            <p className="rack-label">Màn {level} · {levelDef?.difficulty}</p>
            <p className="mt-1 font-bold">{levelDef?.name}</p>
            <ol className="mt-3 flex gap-2" aria-label="Minigame trong màn">
              {[1, 2, 3].map((s) => (
                <li key={s} className={`g-stage-pip ${s < stage || (s === stage && completed) ? 'is-done' : s === stage ? 'is-current' : ''}`}>
                  <span className="sr-only">Minigame {s}{s === stage ? ' (đang chơi)' : ''}</span>
                  <span aria-hidden>{s}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-fog">+{POINTS.challengeComplete} điểm khi hoàn thành. Không giới hạn số lần thử; “Chơi lại” không tốn lượt chơi.</p>
          </section>
          <details className="rack p-4 text-sm" open>
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
              <BookOpen size={16} className="text-gold-400" aria-hidden /> Luật chơi
            </summary>
            <div className="mt-2">
              <HowToContent engine={view.engine} variant={view.variant} />
            </div>
            <details className="mt-3 text-xs text-fog">
              <summary className="cursor-pointer">Thao tác nâng cao (máy tính, bàn phím)</summary>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {controlsHelp(view.engine).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </details>
            <p className="mt-2 text-xs text-fog">Không giới hạn thời gian, không trừ điểm khi sai. Tiến độ tự lưu — tải lại trang vẫn giữ nguyên bảng.</p>
          </details>
          {devTools && !completed && (
            <button type="button" className="btn btn-secondary w-full text-sm" onClick={devSolve}>
              <WandSparkles size={16} aria-hidden /> Giải hộ <span className="dev-badge">DEV</span>
            </button>
          )}
        </aside>
      </div>

      {showHowTo && (
        <HowToDialog
          engine={view.engine}
          variant={view.variant}
          name={view.name}
          onClose={() => {
            markHowToSeen(view.engine, view.variant);
            setShowHowTo(false);
          }}
        />
      )}

      {confirmReset && (
        <ConfirmDialog
          title="Chơi lại minigame này?"
          body="Bảng sẽ trở về trạng thái ban đầu (cùng thử thách). Không tốn lượt chơi, không mất điểm đã có."
          confirm="Chơi lại"
          onConfirm={doReset}
          onCancel={() => setConfirmReset(false)}
        />
      )}

      {result && (
        <div className="g-modal-backdrop" role="presentation">
          <div className="g-modal g-win rack" role="dialog" aria-modal="true" aria-labelledby="win-title">
            {!reducedMotion && <Confetti />}
            <div className="relative flex flex-col items-center text-center">
              <Dato kind={result.levelCompleted ? 'love' : 'happy'} pose={result.levelCompleted ? 'hero' : 'happy'} size={112} />
              <p className="rack-label mt-2">{result.levelCompleted ? `Hoàn thành màn ${level}` : `Minigame ${stage}/${POINTS.challengesPerLevel}`}</p>
              <h2 id="win-title" className="mt-1 text-2xl font-extrabold sm:text-3xl">
                {result.levelCompleted ? `${levelDef?.name ?? `Màn ${level}`} đã khôi phục!` : 'Chính xác!'}
              </h2>
              {result.pointsAwarded > 0 ? (
                <p className="g-points-pop mt-2" aria-label={`Cộng ${result.pointsAwarded} điểm`}>
                  +{result.pointsAwarded} <span className="text-base font-bold">điểm</span>
                </p>
              ) : (
                <p className="mt-2 text-mist">Minigame này đã được tính điểm trước đó.</p>
              )}
              {result.run && (
                <p className="mt-1 text-sm text-mist">
                  Điểm lượt: <b className="text-snow tabular-nums">{result.run.score}</b>/{POINTS.maxPerRun} · {result.run.challengesCompleted}/{POINTS.totalChallenges} minigame
                </p>
              )}
              {(result.run?.newMilestones.length ?? 0) > 0 && (
                <ul className="mt-3 w-full space-y-1.5">
                  {result.run!.newMilestones.map((m) => (
                    <li key={m.key} className="g-unlock">
                      <Sparkles size={16} aria-hidden /> Mở khóa mốc {m.label}: <b>{m.name}</b>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 flex w-full flex-col gap-2">
                {finished ? (
                  <Link href={`/game/${runId}/treasure`} className="btn btn-gold btn-hero" autoFocus>
                    <Vault size={20} aria-hidden /> Tới kho quà cuối
                  </Link>
                ) : nextHref ? (
                  <Link href={nextHref} className="btn btn-primary btn-hero" autoFocus>
                    {result.levelCompleted ? `Sang màn ${result.next!.level}` : 'Minigame tiếp theo'} <ArrowRight size={20} aria-hidden />
                  </Link>
                ) : null}
                <Link href="/game" className="btn btn-secondary">
                  <MapIcon size={18} aria-hidden /> Về bản đồ hành trình
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
      {gate}
    </div>
  );
}

function SaveBadge({ save, completed }: { save: SaveState; completed: boolean }) {
  if (completed) return null;
  const label = save === 'saving' ? 'Đang lưu…' : save === 'saved' ? 'Đã lưu' : save === 'error' ? 'Chưa lưu được' : save === 'pending' ? 'Chưa lưu' : 'Tự lưu';
  return (
    <span className={`g-stat ${save === 'error' ? 'text-noel-400' : save === 'saved' ? 'text-pine-300' : 'text-fog'}`} role="status" aria-live="polite">
      {save === 'saved' ? <CloudCheck size={15} aria-hidden /> : <Cloud size={15} aria-hidden />}
      <span className="hidden sm:inline">{label}</span>
      <span className="sr-only sm:hidden">{label}</span>
    </span>
  );
}

export function ConfirmDialog({ title, body, confirm, onConfirm, onCancel }: { title: string; body: string; confirm: string; onConfirm: () => void; onCancel: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const cancelFn = useRef(onCancel);
  useEffect(() => {
    cancelFn.current = onCancel;
  });
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelFn.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="g-modal-backdrop" role="presentation" onClick={onCancel}>
      <div className="g-modal rack" role="alertdialog" aria-modal="true" aria-labelledby="cf-title" aria-describedby="cf-body" onClick={(e) => e.stopPropagation()}>
        <h2 id="cf-title" className="text-lg font-bold">
          {title}
        </h2>
        <p id="cf-body" className="mt-2 text-sm text-mist">
          {body}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={cancelRef} type="button" className="btn btn-ghost" onClick={onCancel}>
            Hủy
          </button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>
            {confirm}
          </button>
        </div>
      </div>
    </div>
  );
}

const CONFETTI = Array.from({ length: 22 }, (_, i) => i);
function Confetti() {
  return (
    <div className="g-confetti" aria-hidden>
      {CONFETTI.map((i) => (
        <span key={i} style={{ '--i': i, left: `${(i * 37) % 100}%` } as CSSProperties} />
      ))}
    </div>
  );
}
