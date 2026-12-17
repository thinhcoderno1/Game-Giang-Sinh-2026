import 'server-only';
import type { User } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { getCampaign } from '@/lib/campaign/service';
import { audit, track } from '@/lib/server/audit';
import { ensureParticipant } from '@/lib/services/participants';
import { tryQualifyReferralForInvitee } from '@/lib/services/referrals';

export type VerifyVia = 'google' | 'google_link' | 'email_link' | 'password_reset';

/**
 * Đánh dấu tài khoản ĐÃ XÁC MINH (emailVerifiedAt) — điều kiện để mở kho quà, gửi yêu cầu dùng quà và để lượt mời được tính.
 * Chơi game KHÔNG cần bước này. Idempotent.
 * Lời mời đang chờ (PENDING) → VERIFIED, rồi xét đủ điều kiện ngay (người được mời có thể đã xong màn 1 trước khi xác minh).
 */
export async function markIdentityVerified(userId: string, now: Date, via: VerifyVia): Promise<User> {
  const before = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (before.emailVerifiedAt && before.verifiedAt) return before;
  const user = await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: before.emailVerifiedAt ?? now, verifiedAt: before.verifiedAt ?? now } });
  const campaign = await getCampaign();
  await prisma.referral.updateMany({ where: { campaignId: campaign.id, inviteeId: user.id, status: 'PENDING' }, data: { status: 'VERIFIED', verifiedAt: now } });
  await ensureParticipant(campaign, user, now); // idempotent
  await tryQualifyReferralForInvitee(user.id, now).catch(() => undefined);
  await audit(prisma, { actorType: 'USER', actorId: user.id, action: 'IDENTITY_VERIFIED', after: { via } });
  await track(prisma, 'identity_verified', user.id, user.id);
  return user;
}
