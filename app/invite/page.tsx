import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { BadgeCheck, CircleCheck, Hourglass, ShieldCheck, Ticket, UserPlus } from 'lucide-react';
import { AppShell } from '@/components/campaign/AppShell';
import { ShareButtons } from '@/components/campaign/ShareButtons';
import { VerifyNotice } from '@/components/campaign/VerifyNotice';
import { Dato } from '@/components/brand/Dato';
import { getEnv } from '@/lib/env';
import { POINTS, REFERRAL } from '@/lib/campaign/definition';
import { getCampaign } from '@/lib/campaign/service';
import { displayNameOf } from '@/lib/services/dashboard';
import { ensureParticipant } from '@/lib/services/participants';
import { referralSummary } from '@/lib/services/referrals';
import { getNow } from '@/lib/server/clock';
import { pagePlayer } from '@/lib/server/page-auth';

export const metadata: Metadata = { title: 'Mời bạn bè', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const STATUS_VI: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ bạn ấy xác minh email', cls: 'text-quest-muted' },
  VERIFIED: { label: `Chờ hoàn thành ${REFERRAL.qualifyingLevels} màn đầu`, cls: 'text-brand-600' },
  QUALIFIED: { label: 'Hợp lệ', cls: 'text-pine-600' },
  REVIEW: { label: 'Đang xác minh', cls: 'text-quest-amber' },
  REJECTED: { label: 'Không hợp lệ', cls: 'text-noel-600' },
};

const STEPS = [
  { icon: UserPlus, text: 'Người bạn mở link của bạn và tạo tài khoản Game MỚI' },
  { icon: BadgeCheck, text: 'Xác minh email' },
  { icon: CircleCheck, text: `Hoàn thành ${REFERRAL.qualifyingLevels} màn đầu tiên` },
  { icon: ShieldCheck, text: 'Vượt qua kiểm tra chống gian lận' },
];

export default async function InvitePage() {
  const user = await pagePlayer('/invite');
  const now = await getNow();
  const p = await ensureParticipant(await getCampaign(), user, now);
  const s = await referralSummary(user, p.referralCode);
  const link = s.code ? new URL(`/r/${s.code}`, getEnv().APP_BASE_URL).toString() : null;
  const qr = link ? await QRCode.toString(link, { type: 'svg', margin: 1, color: { dark: '#070d1a', light: '#ffffff' } }) : null;
  const per = REFERRAL.perExtraRun;

  return (
    <AppShell userName={displayNameOf(user)} active="invite">
      {!link && <VerifyNotice returnTo="/invite" reason="nhận quà và mời bạn bè" />}
      <div className={link ? 'grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]' : 'grid gap-4'}>
        <section className="rack p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <p className="rack-label">Mời bạn bè</p>
              <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{REFERRAL.message}</h1>
              <p className="mt-2 text-sm text-quest-muted">
                Bạn có 1 lượt mặc định và nhận thêm 1 lượt khi mời đủ {per} bạn hợp lệ, tối đa {REFERRAL.maxRuns} lượt chơi. Lượt thưởng có {POINTS.totalChallenges} màn với đề mới.
              </p>
            </div>
            <span className="hidden sm:block">
              <Dato kind="love" pose="present" size={120} glow={false} animate={false} />
            </span>
          </div>

          <h2 className="mt-5 text-sm font-bold">Một người bạn được tính hợp lệ khi:</h2>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2">
            {STEPS.map((st, k) => (
              <li key={k} className="flex items-start gap-2.5 rounded-xl border border-quest-line/60 bg-quest-canvas/60 p-3 text-sm">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-500 text-xs font-bold text-white">{k + 1}</span>
                <span className="flex-1">{st.text}</span>
                <st.icon size={18} className="shrink-0 text-brand-600" aria-hidden />
              </li>
            ))}
          </ol>

          {link && (
            <>
              <div className="mt-5 rounded-xl bg-quest-canvas p-3">
                <p className="text-xs text-quest-muted">Link giới thiệu của bạn</p>
                <p className="break-all font-mono text-quest-amber">{link}</p>
              </div>
              <div className="mt-3">
                <ShareButtons link={link} text="Cùng mình vượt ải Giáng sinh với DATO và săn quà VPS từ InterData!" />
              </div>
            </>
          )}

          <div className="mt-6 flex items-center gap-3">
            <Ticket size={26} className="text-brand-600" aria-hidden />
            <div className="flex-1">
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-semibold">{s.extraRunsEarned ? 'Đã nhận lượt thưởng' : 'Tiến độ nhận lượt thưởng'}</p>
                <p className="text-lg font-extrabold tabular-nums">
                  {s.progressToNext}/{per}
                </p>
              </div>
              <div className="g-ref-dots mt-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={per} aria-valuenow={s.progressToNext} aria-label={`Tiến độ ${s.progressToNext} trên ${per} bạn hợp lệ`}>
                {Array.from({ length: per }, (_, i) => (
                  <span key={i} className={i < s.progressToNext ? 'is-on' : ''} />
                ))}
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { l: 'Hợp lệ', v: s.qualified, icon: CircleCheck, c: 'text-pine-600' },
              { l: 'Đang chờ', v: s.pending, icon: Hourglass, c: 'text-brand-600' },
              { l: 'Đang xác minh', v: s.review, icon: ShieldCheck, c: 'text-quest-amber' },
              { l: 'Lượt đã nhận', v: s.extraRunsEarned, icon: Ticket, c: 'text-quest-ink' },
            ].map((x) => (
              <div key={x.l} className="rounded-xl border border-quest-line/50 bg-quest-tint/60 p-3">
                <p className="flex items-center gap-1.5 text-xs text-quest-muted">
                  <x.icon size={13} className={x.c} aria-hidden /> {x.l}
                </p>
                <p className="mt-0.5 text-2xl font-extrabold tabular-nums">{x.v}</p>
              </div>
            ))}
          </div>
        </section>
        {qr && (
          <section className="rack flex flex-col items-center p-5 text-center">
            <p className="rack-label">Mã QR</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/svg+xml;base64,${Buffer.from(qr).toString('base64')}`} alt={`Mã QR link giới thiệu ${s.code}`} className="mt-3 h-48 w-48 rounded-xl" />
            <p className="mt-2 font-mono text-lg tracking-[0.3em] text-quest-amber">{s.code}</p>
            <p className="mt-2 text-xs text-quest-muted">Bạn bè quét mã để mở link giới thiệu của bạn.</p>
          </section>
        )}
      </div>
      <section className="rack mt-4 p-5">
        <h2 className="text-lg font-bold">Lịch sử giới thiệu</h2>
        {s.history.length === 0 ? (
          <p className="mt-2 text-sm text-quest-muted">Chưa có ai đăng ký qua link của bạn.</p>
        ) : (
          <ul className="mt-3 divide-y divide-quest-line">
            {s.history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 truncate">{h.invitee}</span>
                <span className={`shrink-0 ${STATUS_VI[h.status]?.cls ?? ''}`}>{STATUS_VI[h.status]?.label ?? h.status}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-quest-muted">
          Một số lượt mời cần được rà soát thêm theo thể lệ. Hệ thống không tự động loại chỉ vì hai người dùng chung mạng Internet.
        </p>
      </section>
    </AppShell>
  );
}
