import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { BadgeCheck, CircleCheck, Hourglass, ShieldCheck, Ticket, UserPlus } from 'lucide-react';
import { AppShell } from '@/components/campaign/AppShell';
import { ShareButtons } from '@/components/campaign/ShareButtons';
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
  PENDING: { label: 'Chờ bạn ấy xác minh tài khoản', cls: 'text-mist' },
  VERIFIED: { label: 'Chờ hoàn thành màn 1', cls: 'text-signal' },
  QUALIFIED: { label: 'Hợp lệ', cls: 'text-pine-300' },
  REVIEW: { label: 'Đang xác minh', cls: 'text-gold-300' },
  REJECTED: { label: 'Không hợp lệ', cls: 'text-noel-400' },
};

const STEPS = [
  { icon: UserPlus, text: 'Người bạn mở link của bạn và tạo tài khoản Portal InterData MỚI' },
  { icon: BadgeCheck, text: 'Xác thực tài khoản Portal' },
  { icon: CircleCheck, text: `Hoàn thành đủ ${POINTS.challengesPerLevel} minigame của màn 1` },
  { icon: ShieldCheck, text: 'Vượt qua kiểm tra chống gian lận' },
];

export default async function InvitePage() {
  const user = await pagePlayer('/invite');
  const now = await getNow();
  const p = await ensureParticipant(await getCampaign(), user, now);
  const s = await referralSummary(user, p.referralCode);
  const link = new URL(`/r/${s.code}`, getEnv().APP_BASE_URL).toString();
  const qr = await QRCode.toString(link, { type: 'svg', margin: 1, color: { dark: '#070d1a', light: '#ffffff' } });
  const qrSrc = `data:image/svg+xml;base64,${Buffer.from(qr).toString('base64')}`;
  const per = REFERRAL.perExtraRun;

  return (
    <AppShell userName={displayNameOf(user)} active="invite">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rack p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <p className="rack-label">Mời bạn bè</p>
              <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{REFERRAL.message}</h1>
              <p className="mt-2 text-sm text-mist">
                Cứ đủ {per} bạn hợp lệ, bạn nhận thêm 1 lượt chơi — một hành trình {POINTS.totalChallenges} thử thách hoàn toàn mới, chơi được ngay trong ngày. Không giới hạn số lượt. Không có quà cho số lượng mời trung gian.
              </p>
            </div>
            <span className="hidden sm:block">
              <Dato kind="love" pose="present" size={120} />
            </span>
          </div>

          <h2 className="mt-5 text-sm font-bold">Một người bạn được tính hợp lệ khi:</h2>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2">
            {STEPS.map((st, k) => (
              <li key={k} className="flex items-start gap-2.5 rounded-xl border border-night-500/60 bg-night-950/60 p-3 text-sm">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-500 text-xs font-bold">{k + 1}</span>
                <span className="flex-1">{st.text}</span>
                <st.icon size={18} className="shrink-0 text-signal" aria-hidden />
              </li>
            ))}
          </ol>

          <div className="mt-5 rounded-xl bg-night-950 p-3">
            <p className="text-xs text-mist">Link giới thiệu của bạn</p>
            <p className="break-all font-mono text-gold-300">{link}</p>
          </div>
          <div className="mt-3">
            <ShareButtons link={link} text="Cùng mình vượt ải Giáng sinh với DATO và săn quà VPS từ InterData!" />
          </div>

          <div className="mt-6 flex items-center gap-3">
            <Ticket size={26} className="text-signal" aria-hidden />
            <div className="flex-1">
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-semibold">Tiến độ tới lượt tiếp theo</p>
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
              { l: 'Hợp lệ', v: s.qualified, icon: CircleCheck, c: 'text-pine-300' },
              { l: 'Đang chờ', v: s.pending, icon: Hourglass, c: 'text-signal' },
              { l: 'Đang xác minh', v: s.review, icon: ShieldCheck, c: 'text-gold-300' },
              { l: 'Lượt đã nhận', v: s.extraRunsEarned, icon: Ticket, c: 'text-snow' },
            ].map((x) => (
              <div key={x.l} className="rounded-xl border border-night-500/50 bg-night-700/60 p-3">
                <p className="flex items-center gap-1.5 text-xs text-mist">
                  <x.icon size={13} className={x.c} aria-hidden /> {x.l}
                </p>
                <p className="mt-0.5 text-2xl font-extrabold tabular-nums">{x.v}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="rack flex flex-col items-center p-5 text-center">
          <p className="rack-label">Mã QR</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrSrc} alt={`Mã QR link giới thiệu ${s.code}`} className="mt-3 h-48 w-48 rounded-xl" />
          <p className="mt-2 font-mono text-lg tracking-[0.3em] text-gold-300">{s.code}</p>
          <p className="mt-2 text-xs text-fog">Bạn bè quét mã để mở link giới thiệu của bạn.</p>
        </section>
      </div>
      <section className="rack mt-4 p-5">
        <h2 className="text-lg font-bold">Lịch sử giới thiệu</h2>
        {s.history.length === 0 ? (
          <p className="mt-2 text-sm text-mist">Chưa có ai đăng ký qua link của bạn.</p>
        ) : (
          <ul className="mt-3 divide-y divide-night-600">
            {s.history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 truncate">{h.invitee}</span>
                <span className={`shrink-0 ${STATUS_VI[h.status]?.cls ?? ''}`}>{STATUS_VI[h.status]?.label ?? h.status}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-fog">
          Lượt mời được tính khi bạn được mời hoàn thành màn 1 và xác minh tài khoản bằng Google. Không tính lượt click, tài khoản đã có từ trước hoặc tự giới thiệu. Một số trường hợp cần xác minh thêm theo thể lệ. Hệ thống không tự động loại chỉ vì dùng chung mạng Internet.
        </p>
      </section>
    </AppShell>
  );
}
