'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Map as MapIcon, Ticket, Vault } from 'lucide-react';
import { LEVELS, MILESTONES, POINTS, REFERRAL } from '@/lib/campaign/definition';
import { api } from '@/lib/client/api';
import { play } from '@/lib/client/sound';
import { Dato, type DatoKind, type DatoPose } from '@/components/brand/Dato';
import { ENGINE_META } from '@/components/game/engineMeta';
import { howTo } from '@/components/game/HowTo';

const rewardMilestones = MILESTONES.filter((m) => !m.requiresAllLevels);
const finalMilestone = MILESTONES.find((m) => m.requiresAllLevels);
/** Số màn ở mức hiển thị "Dễ"/"Trung bình" và mốc quà đạt được khi xong các màn đó (tính từ cấu hình, không hard-code) */
const easyLevels = LEVELS.filter((l) => l.difficulty !== 'Thử thách').length;
const easyMilestone = [...rewardMilestones].reverse().find((m) => m.points <= easyLevels * POINTS.challengesPerLevel * POINTS.challengeComplete);
/** Một minigame tiêu biểu cho mỗi loại (biến thể gặp đầu tiên trên bản đồ) */
const FIRST_VARIANT = Object.fromEntries(
  LEVELS.flatMap((l) => l.challenges)
    .reverse()
    .map((c) => [c.engine, c.variant]),
) as Record<keyof typeof ENGINE_META, string>;

interface Step {
  kicker: string;
  title: string;
  dato: { kind: DatoKind; pose: DatoPose };
  body: React.ReactNode;
}

const STEPS: Step[] = [
  {
    kicker: 'Xin chào!',
    title: 'Mình là DATO — trợ lý robot của InterData',
    dato: { kind: 'happy', pose: 'hello' },
    body: (
      <>
        <p>
          Đêm Giáng sinh, xưởng quà và Data Center bị mất kết nối. Cùng mình khôi phục từng hệ thống để giải cứu <b className="text-quest-amber">kho quà Giáng sinh</b> nhé!
        </p>
        <p className="mt-2 text-quest-muted">Mọi thử thách đều là câu đố logic — không cần may mắn, chỉ cần suy luận.</p>
      </>
    ),
  },
  {
    kicker: 'Bản đồ hành trình',
    title: `${LEVELS.length} màn, mỗi màn 1 minigame`,
    dato: { kind: 'def', pose: 'point' },
    body: (
      <>
        <ul className="g-onb-list">
          <li>Chơi theo thứ tự: màn sau mở khi bạn hoàn thành màn trước.</li>
          <li>
            {easyLevels} màn đầu ở mức “Dễ” và “Trung bình”
            {easyMilestone && (
              <>
                {' '}— xong {easyLevels} màn là đạt <b className="text-quest-amber">{easyMilestone.points} điểm</b>, mở quà <b className="text-quest-amber">{easyMilestone.name}</b>
              </>
            )}
            . Các màn cuối là “Thử thách” để mở kho quà cuối.
          </li>
          <li>Không giới hạn thời gian, không trừ điểm khi sai, chơi lại thoải mái, tiến độ tự lưu.</li>
        </ul>
        <p className="mt-3 text-sm font-semibold">4 loại minigame — mỗi loại đều có nút “Cách chơi” khi vào chơi:</p>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {(Object.keys(ENGINE_META) as (keyof typeof ENGINE_META)[]).map((k) => {
            const m = ENGINE_META[k];
            return (
              <li key={k} className="flex gap-2 rounded-lg bg-quest-canvas p-2.5 text-sm">
                <m.icon size={18} aria-hidden className="mt-0.5 shrink-0 text-brand-600" />
                <span>
                  <b>{m.label}:</b> <span className="text-quest-muted">{howTo(k, FIRST_VARIANT[k] ?? 'classic').goal}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </>
    ),
  },
  {
    kicker: 'Điểm & cột mốc',
    title: `+${POINTS.challengeComplete} điểm mỗi màn, tối đa ${POINTS.maxPerRun} điểm/lượt`,
    dato: { kind: 'wink', pose: 'present' },
    body: (
      <>
        <ul className="g-onb-milestones">
          {rewardMilestones.map((m) => (
            <li key={m.key}>
              <span className="g-onb-pts">{m.points}</span>
              <span>{m.name}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-quest-muted">Mỗi cột mốc nhận <b className="text-quest-ink">một lần cho mỗi tài khoản</b> trong toàn chương trình. Quà vào “Kho quà của tôi”.</p>
      </>
    ),
  },
  {
    kicker: 'Kho quà cuối & lượt chơi',
    title: `Đủ ${POINTS.finalThreshold} điểm và ${POINTS.totalChallenges}/${POINTS.totalChallenges} màn để mở kho quà`,
    dato: { kind: 'hero', pose: 'hero' },
    body: (
      <>
        <ul className="g-onb-list">
          <li>
            <Vault size={16} className="mr-1 inline text-quest-amber" aria-hidden />
            {finalMilestone?.conditions}
          </li>
          <li>
            <Ticket size={16} className="mr-1 inline text-brand-600" aria-hidden />
            Mỗi tài khoản có 1 lượt mặc định. Mời {REFERRAL.perExtraRun} bạn hợp lệ để nhận thêm 1 lượt, tối đa {REFERRAL.maxRuns} lượt chơi. Xác minh email để nhận quà và mời bạn bè.
          </li>
          <li>Đăng nhập hay xem hướng dẫn không tốn lượt. Lượt chỉ được tính khi bạn bấm “Bắt đầu lượt chơi”.</li>
        </ul>
      </>
    ),
  },
];

/**
 * Hướng dẫn cùng DATO (3–4 bước). Chỉ đọc — KHÔNG bắt đầu lượt chơi.
 * mode "first": nút cuối gọi POST /api/me/onboarded rồi onDone(). mode "review": xem lại từ trang hướng dẫn.
 */
export function Onboarding({ mode, onDone }: { mode: 'first' | 'review'; onDone?: () => void }) {
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const step = STEPS[i]!;
  const last = i === STEPS.length - 1;

  useEffect(() => {
    headingRef.current?.focus();
  }, [i]);

  const finish = async () => {
    setBusy(true);
    // Lỗi (ví dụ tài khoản chưa xác thực) không chặn việc xem bản đồ — banner trên bản đồ sẽ hướng dẫn tiếp
    await api('/api/me/onboarded', { method: 'POST' });
    setBusy(false);
    play('select');
    onDone?.();
  };

  const go = (d: number) => {
    play('select');
    setI((x) => Math.max(0, Math.min(STEPS.length - 1, x + d)));
  };

  const card = (
    <div className="g-onb rack">
      <div className="g-onb-stage" aria-hidden>
        <Dato key={i} kind={step.dato.kind} pose={step.dato.pose} size={170} glow={false} animate={false} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3">
          <p className="rack-label">{step.kicker}</p>
          <p className="text-xs font-semibold text-quest-muted tabular-nums">
            {i + 1}/{STEPS.length}
          </p>
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="mt-2 text-2xl font-extrabold leading-tight outline-none sm:text-3xl">
          {step.title}
        </h2>
        <div className="mt-3 leading-relaxed" aria-live="polite">
          {step.body}
        </div>
        <div className="g-onb-dots mt-5" aria-hidden>
          {STEPS.map((_, k) => (
            <span key={k} className={k === i ? 'is-on' : k < i ? 'is-past' : ''} />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {i > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => go(-1)}>
              <ArrowLeft size={18} aria-hidden /> Quay lại
            </button>
          )}
          {!last ? (
            <button type="button" className="btn btn-primary ml-auto" onClick={() => go(1)}>
              Tiếp theo <ArrowRight size={18} aria-hidden />
            </button>
          ) : mode === 'first' ? (
            <button type="button" className="btn btn-primary btn-hero ml-auto" onClick={finish} disabled={busy}>
              <MapIcon size={20} aria-hidden /> {busy ? 'Đang mở bản đồ…' : 'Xem bản đồ hành trình'}
            </button>
          ) : (
            <Link href="/game" className="btn btn-primary btn-hero ml-auto">
              <MapIcon size={20} aria-hidden /> Về bản đồ hành trình
            </Link>
          )}
        </div>
        {mode === 'first' && !last && (
          <button type="button" className="mt-3 self-start text-sm text-quest-muted underline-offset-4 hover:text-quest-muted hover:underline" onClick={finish} disabled={busy}>
            Bỏ qua hướng dẫn
          </button>
        )}
      </div>
    </div>
  );

  if (mode === 'review') return card;
  return (
    <div className="g-onb-overlay" role="dialog" aria-modal="true" aria-label="Hướng dẫn cùng DATO">
      {card}
    </div>
  );
}
