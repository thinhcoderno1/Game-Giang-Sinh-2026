import type { Metadata } from 'next';
import { AppShell } from '@/components/campaign/AppShell';
import { RewardsClient } from '@/components/campaign/RewardsClient';
import { VerifyNotice } from '@/components/campaign/VerifyNotice';
import { verificationGap } from '@/lib/auth/session';
import { displayNameOf } from '@/lib/services/dashboard';
import { listRewards } from '@/lib/services/rewards';
import { getNow } from '@/lib/server/clock';
import { getEnv } from '@/lib/env';
import { pagePlayer } from '@/lib/server/page-auth';

export const metadata: Metadata = { title: 'Kho quà của tôi', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function RewardsPage() {
  const user = await pagePlayer('/rewards');
  const items = await listRewards(user, await getNow());
  return (
    <AppShell userName={displayNameOf(user)} active="rewards">
      <p className="rack-label">Kho quà</p>
      <h1 className="mb-1 mt-1 text-2xl font-extrabold">Kho quà của tôi</h1>
      <p className="mb-5 text-sm text-quest-muted">Bấm <b>NHẬN QUÀ</b> để gửi voucher đến email đăng ký. Quà gắn với tài khoản Game, không chuyển nhượng và không quy đổi thành tiền mặt.</p>
      {verificationGap(user) && items.some((i) => i.status === 'AVAILABLE') && <VerifyNotice returnTo="/rewards" reason="nhận quà" />}
      <RewardsClient items={items} portalRegisterUrl={getEnv().PORTAL_REGISTER_URL || null} verified={!verificationGap(user)} />
    </AppShell>
  );
}
