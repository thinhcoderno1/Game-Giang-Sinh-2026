import 'server-only';
import { cookies } from 'next/headers';
import type { User } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { getCampaign } from '@/lib/campaign/service';
import { verifyPayload } from '@/lib/security/crypto';
import { getRequestMeta } from '@/lib/security/request';
import { audit, track } from '@/lib/server/audit';
import { ensureParticipant } from '@/lib/services/participants';
import { REF_COOKIE, recordReferralOnLogin, type RefAttribution } from '@/lib/services/referrals';
import { ensureDeviceId } from '@/lib/security/device';
import { recordLoginSignals } from '@/lib/security/risk';
import { createSession } from './session';

export type LoginMethod = 'password' | 'google' | 'dev';

/** Chỉ cho phép đường dẫn nội bộ (chống open redirect) */
export function safeReturnTo(v: string | null | undefined): string {
  if (!v || !v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || v.length > 200) return '/game';
  // Không quay lại các trang xác thực (tránh vòng lặp)
  if (/^\/(dang-nhap|dang-ky|quen-mat-khau|dat-lai-mat-khau|auth\/)/.test(v)) return '/game';
  return v;
}

/**
 * Bước chung sau khi đã xác minh danh tính (mật khẩu / Google / dev):
 * xoay vòng session, ghi referral (CHỈ khi tài khoản vừa được tạo), đảm bảo hồ sơ tham gia, ghi tín hiệu chống gian lận.
 * Không cộng thưởng referral ở đây — referral chỉ được tính khi người được mời xác minh tài khoản + hoàn thành đủ màn 1.
 */
export async function finishLogin(user: User, opts: { isNewUser: boolean; remember: boolean; method: LoginMethod }, now: Date): Promise<void> {
  const meta = await getRequestMeta();
  const deviceHash = await ensureDeviceId();
  await createSession(user.id, { ipHash: meta.ipHash, uaHash: meta.uaHash, deviceHash }, { remember: opts.remember });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });

  const jar = await cookies();
  const attribution = verifyPayload<RefAttribution>('ref', jar.get(REF_COOKIE)?.value);
  await recordReferralOnLogin(user, opts.isNewUser, attribution, now);
  if (attribution) jar.delete(REF_COOKIE);

  const campaign = await getCampaign();
  await ensureParticipant(campaign, user, now);
  // Tín hiệu đăng nhập (thiết bị dùng chung nhiều tài khoản). Chỉ để rà soát — KHÔNG chặn đăng nhập.
  await recordLoginSignals(campaign.id, user.id, { deviceHash, ipHash: meta.ipHash }, now).catch((e) =>
    console.error('[risk] login signals failed', e instanceof Error ? e.message : e),
  );
  await audit(prisma, { actorType: 'USER', actorId: user.id, action: 'LOGIN', after: { isNewUser: opts.isNewUser, method: opts.method } });
  await track(prisma, 'auth_success', `${user.id}:${now.getTime()}`, user.id, { method: opts.method });
  if (opts.isNewUser) await track(prisma, 'account_created', user.id, user.id, { method: opts.method });
}
