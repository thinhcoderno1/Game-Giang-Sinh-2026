import 'server-only';
import type { Campaign, CampaignUser, User } from '@/lib/generated/prisma/client';
import { prisma } from '@/lib/db';
import { campaignStatus } from '@/lib/campaign/service';
import { referralCode } from '@/lib/security/crypto';
import { audit, track } from '@/lib/server/audit';
import { playGap } from '@/lib/auth/session';

/**
 * Đảm bảo người dùng có hồ sơ tham gia (mã giới thiệu riêng) và 01 lượt mặc định khi chương trình đang mở.
 * Idempotent nhờ unique constraint — đăng nhập nhiều lần vẫn chỉ 1 lượt mặc định (AUTH-03).
 */
export async function ensureParticipant(campaign: Campaign, user: User, now: Date): Promise<CampaignUser> {
  let p = await prisma.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } } });
  for (let attempt = 0; !p && attempt < 6; attempt++) {
    await prisma.campaignUser.createMany({
      data: [{ campaignId: campaign.id, userId: user.id, referralCode: referralCode(8) }],
      skipDuplicates: true,
    });
    p = await prisma.campaignUser.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } } });
  }
  if (!p) throw new Error('Could not create participant');
  // Lượt mặc định: mọi tài khoản Game đã kích hoạt (không cần xác minh để chơi)
  if (!playGap(user) && campaignStatus(campaign, now).accepting) {
    const { count } = await prisma.runGrant.createMany({
      data: [{ campaignId: campaign.id, userId: user.id, source: 'DEFAULT', batch: 0 }],
      skipDuplicates: true,
    });
    if (count > 0) {
      await audit(prisma, { actorType: 'SYSTEM', action: 'RUN_GRANT_DEFAULT', entityType: 'user', entityId: user.id });
      await track(prisma, 'game_started', user.id, user.id);
    }
  }
  return p;
}
