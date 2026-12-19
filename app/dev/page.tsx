import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppShell } from '@/components/campaign/AppShell';
import { DevPanel } from '@/components/dev/DevPanel';
import { prisma } from '@/lib/db';
import { getEnv, devToolsEnabled } from '@/lib/env';
import { CONFIG_VERSION } from '@/lib/campaign/definition';
import { REWARD_VOUCHER_MAIL_SUBJECT } from '@/lib/email';
import { getSessionUser } from '@/lib/auth/session';
import { getCampaign } from '@/lib/campaign/service';
import { displayNameOf } from '@/lib/services/dashboard';
import { getNow } from '@/lib/server/clock';

export const metadata: Metadata = { title: 'Công cụ dev', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function DevPage() {
  const env = getEnv();
  if (!devToolsEnabled() || (env.APP_ENV !== 'development' && env.APP_ENV !== 'test')) notFound();
  const [user, campaign, now, clock] = await Promise.all([getSessionUser(), getCampaign(), getNow(), prisma.devClock.findUnique({ where: { id: 1 } })]);
  const defs = await prisma.rewardDefinition.findMany({ where: { campaignId: campaign.id, configVersion: CONFIG_VERSION, sourceType: 'FINAL' }, orderBy: { sortOrder: 'asc' }, include: { inventory: true } });
  const mails = await prisma.devMail.findMany({
    where: { OR: [{ subject: { not: REWARD_VOUCHER_MAIL_SUBJECT } }, { to: user?.email ?? '' }] },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  const runs = user ? await prisma.gameRun.findMany({ where: { userId: user.id, campaignId: campaign.id }, orderBy: { runNumber: 'desc' }, select: { id: true, runNumber: true, status: true } }) : [];
  return (
    <AppShell userName={user ? displayNameOf(user) : undefined}>
      <p className="rack-label">Development only</p>
      <h1 className="mb-1 mt-1 text-2xl font-extrabold">Công cụ giả lập</h1>
      <p className="mb-4 text-sm text-mist">
        Trang này trả 404 trên staging/production. Dữ liệu chỉ nằm trong DB dev, không phát thưởng thật. {!user && <Link href="/auth/mock?returnTo=/dev" className="underline">Đăng nhập giả lập</Link>}
      </p>
      <DevPanel
        now={now.toISOString()}
        clock={clock ? { fixedNow: clock.fixedNow?.toISOString() ?? null, offsetMs: clock.offsetMs.toString() } : null}
        campaignState={campaign.state}
        loggedIn={!!user}
        inventory={defs.filter((d) => d.quantity !== null).map((d) => ({ code: d.code, name: d.name, quantity: d.quantity!, remaining: d.inventory?.remainingQuantity ?? 0 }))}
        finalCodes={defs.map((d) => ({ code: d.code, name: d.name }))}
        runs={runs}
      />
      <section id="hop-thu" className="rack mt-6 p-4">
        <h2 className="text-lg font-bold">Hộp thư giả lập (EMAIL_TRANSPORT=dev)</h2>
        <p className="mb-3 text-sm text-mist">10 email gần nhất. Đăng nhập bằng tài khoản đã nhận quà để đọc email voucher của bạn.</p>
        {mails.length === 0 ? (
          <p className="text-sm text-mist">Chưa có email.</p>
        ) : (
          <ul className="space-y-2">
            {mails.map((m) => {
              const isVoucher = m.subject === REWARD_VOUCHER_MAIL_SUBJECT;
              const url = /https?:\/\/\S+/.exec(m.text)?.[0];
              return (
                <li key={m.id} className="rounded-lg border border-night-500 p-3 text-sm">
                  <p>
                    <b>{m.subject}</b> → {m.to} <span className="text-mist">· {m.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</span>
                  </p>
                  {isVoucher ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-brand-600">Đọc email</summary>
                      <p className="mt-2 whitespace-pre-wrap break-words">{m.text}</p>
                    </details>
                  ) : url && (
                    <a href={url} className="break-all text-signal underline">
                      {url}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
