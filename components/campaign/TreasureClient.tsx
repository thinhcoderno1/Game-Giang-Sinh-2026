'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Crown, FastForward, Gem, Gift, Lock, ShieldCheck, Sparkles, Vault } from 'lucide-react';
import { POINTS } from '@/lib/campaign/definition';
import type { PublicReward } from '@/lib/services/rewards';
import { api } from '@/lib/client/api';
import { useReducedMotion } from '@/lib/client/hooks';
import { play } from '@/lib/client/sound';
import { Dato } from '@/components/brand/Dato';
import { useToast } from '@/components/ui/Toast';
import { useCaptchaGate } from '@/components/game/CaptchaGate';
import { VERIFY_GUIDE, isVerificationError } from '@/components/game/engineMeta';
import { verifyHref } from './VerifyNotice';

const TIER = {
  LEGENDARY: { label: 'Legendary', color: 'var(--color-tier-legendary)', icon: Crown, sound: 'legendary' },
  EPIC: { label: 'Epic', color: 'var(--color-tier-epic)', icon: Gem, sound: 'epic' },
  RARE: { label: 'Rare', color: 'var(--color-tier-rare)', icon: Sparkles, sound: 'rare' },
  COMMON: { label: 'Common', color: 'var(--color-tier-common)', icon: Gift, sound: 'common' },
} as const;
type TierKey = keyof typeof TIER;
const tierOf = (t: string) => TIER[(t in TIER ? t : 'COMMON') as TierKey];

const REVIEW_MSG = 'Tài khoản của bạn đang được InterData xác minh an toàn. Kho quà sẽ mở ngay sau khi xác minh xong — tiến độ và điểm của bạn vẫn được giữ nguyên.';

/**
 * Mở kho quà cuối: client chỉ gửi yêu cầu; SERVER bốc thăm (CSPRNG) và quyết định quà. Hoạt ảnh (~1,2s) chỉ trình bày kết quả.
 * Không có hiệu ứng "suýt trúng", có nút bỏ qua, tôn trọng prefers-reduced-motion.
 */
export function TreasureClient({
  runId,
  eligible,
  underReview,
  claimed,
  score,
  challengesCompleted,
  needsVerify,
}: {
  runId: string;
  eligible: boolean;
  underReview: boolean;
  claimed: PublicReward | null;
  score: number;
  challengesCompleted: number;
  /** Chưa xác minh tài khoản → nút mở kho chuyển thành "Xác minh để mở kho quà" (API cũng chặn) */
  needsVerify: boolean;
}) {
  const [phase, setPhase] = useState<'idle' | 'opening' | 'revealed'>(claimed ? 'revealed' : 'idle');
  const [reward, setReward] = useState<PublicReward | null>(claimed);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(underReview && !claimed);
  const toast = useToast();
  const reduced = useReducedMotion();
  const { guard, gate } = useCaptchaGate();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    if (phase === 'revealed') resultRef.current?.focus();
  }, [phase]);

  const reveal = (r: PublicReward) => {
    if (timer.current) clearTimeout(timer.current);
    setPhase('revealed');
    play(tierOf(r.tier).sound);
  };

  const open = async () => {
    setBusy(true);
    const r = await guard(() => api<{ alreadyClaimed: boolean; reward: PublicReward }>(`/api/runs/${runId}/treasure/claim`, { method: 'POST' }));
    setBusy(false);
    if (!r.ok) {
      if (r.error.code === 'REVIEW_REQUIRED') return setReview(true);
      return toast(isVerificationError(r.error.code) ? `${r.error.message} ${VERIFY_GUIDE}` : r.error.message, 'error');
    }
    setReward(r.data.reward);
    if (reduced || r.data.alreadyClaimed) return reveal(r.data.reward);
    setPhase('opening');
    play('open');
    timer.current = setTimeout(() => reveal(r.data.reward), 1200);
  };

  const t = reward ? tierOf(reward.tier) : null;

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative my-6 h-56 w-56 sm:h-64 sm:w-64" style={{ perspective: 600 }} aria-hidden>
        {phase !== 'idle' && t && (
          <div
            className="absolute inset-[-40px] rounded-full"
            style={{
              background: `repeating-conic-gradient(from 0deg, color-mix(in srgb, ${t.color} 22%, transparent) 0deg 10deg, transparent 10deg 30deg)`,
              animation: phase === 'revealed' ? 'rays .8s ease-out both' : undefined,
              opacity: phase === 'revealed' ? 1 : 0,
            }}
          />
        )}
        {phase === 'idle' && !reduced && eligible && <span className="g-vault-glow" />}
        <svg viewBox="0 0 200 200" className="relative h-full w-full" style={phase === 'opening' ? { animation: 'shake .25s linear 4' } : undefined}>
          <ellipse cx="100" cy="182" rx="74" ry="8" fill="#000" opacity="0.35" />
          <rect x="30" y="95" width="140" height="80" rx="12" fill="#102681" stroke="#050a14" strokeWidth="5" />
          <rect x="30" y="118" width="140" height="10" fill="#ffc247" />
          <rect x="44" y="140" width="112" height="4" rx="2" fill="#1d3591" />
          <rect x="44" y="152" width="112" height="4" rx="2" fill="#1d3591" />
          <circle cx="56" cy="164" r="3" fill="#5fb6ff" />
          <circle cx="66" cy="164" r="3" fill={eligible || phase !== 'idle' ? '#7fe0a8' : '#4558a4'} />
          <rect x="86" y="108" width="28" height="32" rx="5" fill="#ffc247" stroke="#050a14" strokeWidth="4" />
          <circle cx="100" cy="122" r="4" fill="#050a14" />
          <g style={{ transformOrigin: '100px 95px', transformBox: 'view-box', animation: phase !== 'idle' ? 'lid-open .9s ease-out forwards' : undefined }}>
            <path d="M30 95 Q30 50 100 50 Q170 50 170 95 Z" fill="#0043ec" stroke="#050a14" strokeWidth="5" />
            <path d="M92 52h16v43H92z" fill="#ffc247" />
            <path d="M40 80 Q60 62 100 60" stroke="#448dff" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.6" />
          </g>
          {phase === 'revealed' && t && <circle cx="100" cy="98" r="30" fill={t.color} opacity="0.5" />}
        </svg>
      </div>

      {phase === 'idle' && review && (
        <div className="g-banner w-full max-w-md text-left" role="status">
          <ShieldCheck size={20} className="shrink-0 text-signal" aria-hidden />
          <p className="text-sm">{REVIEW_MSG}</p>
        </div>
      )}
      {phase === 'idle' && !review && (
        <>
          {eligible && needsVerify ? (
            <>
              <Link href={verifyHref(`/game/${runId}/treasure`)} prefetch={false} className="btn btn-gold btn-hero">
                <ShieldCheck size={22} aria-hidden /> Xác minh để mở kho quà
              </Link>
              <p className="mt-3 max-w-sm text-sm text-mist">Bạn đã đủ điều kiện! Xác minh tài khoản bằng Google (1 lần) để mở kho quà — mỗi tài khoản Google chỉ xác minh được một tài khoản Game.</p>
            </>
          ) : (
            <button type="button" className="btn btn-gold btn-hero" onClick={open} disabled={!eligible || busy} aria-busy={busy}>
              {eligible ? <Vault size={22} aria-hidden /> : <Lock size={20} aria-hidden />} {busy ? 'Đang mở…' : 'Mở kho quà'}
            </button>
          )}
          {!eligible && (
            <p className="mt-3 max-w-sm text-sm text-mist">
              Cần đủ {POINTS.finalThreshold} điểm và hoàn thành {POINTS.totalChallenges}/{POINTS.totalChallenges} minigame của lượt này. Hiện tại: {score} điểm · {challengesCompleted}/{POINTS.totalChallenges}.
            </p>
          )}
        </>
      )}
      {phase === 'opening' && (
        <button type="button" className="btn btn-ghost text-sm" onClick={() => reward && reveal(reward)}>
          <FastForward size={16} aria-hidden /> Bỏ qua hoạt ảnh
        </button>
      )}
      <div aria-live="polite" className="w-full">
        {phase === 'revealed' && reward && t && (
          <div className="mx-auto w-full max-w-md animate-rise">
            <p className="chip mx-auto" style={{ color: t.color }}>
              <t.icon size={14} aria-hidden /> {t.label}
            </p>
            <h2 ref={resultRef} tabIndex={-1} className="mt-3 text-3xl font-extrabold outline-none" style={{ color: t.color }}>
              {reward.name}
            </h2>
            {reward.status === 'REVIEW' && <p className="mt-2 text-sm text-gold-300">Trạng thái: Đang xác minh</p>}
            <p className="mt-3 rounded-xl bg-night-950 p-3 text-left text-sm text-mist">{reward.conditions}</p>
            {reward.voucherCode && (
              <p className="mt-3 rounded-xl bg-night-950 p-3 text-sm">
                <span className="block text-xs text-mist">{reward.codeMode === 'UNIQUE' ? 'Mã riêng của bạn (dùng một lần)' : 'Mã voucher'}</span>
                <b className="break-all font-mono text-xl text-gold-300">{reward.voucherCode}</b>
              </p>
            )}
            {reward.codeStatus === 'PENDING' && <p className="mt-3 text-sm text-gold-300">InterData đang chuẩn bị mã voucher — mã sẽ hiện trong “Kho quà của tôi”.</p>}
            <p className="mt-2 text-sm text-mist">Hạn sử dụng: {new Date(reward.expiresAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>
            <div className="mt-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Dato kind="love" pose="present" size={90} />
              <div className="flex flex-col gap-2">
                <Link href="/rewards" className="btn btn-primary">
                  Xem kho quà của tôi
                </Link>
                <Link href="/game" className="btn btn-secondary">
                  Về hành trình
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
      {gate}
    </div>
  );
}
