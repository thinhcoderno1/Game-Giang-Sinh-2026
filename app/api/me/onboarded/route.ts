import { requirePlayer } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { getCampaign } from '@/lib/campaign/service';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';

/** Đánh dấu đã xem hướng dẫn cùng DATO. KHÔNG tiêu lượt chơi. Idempotent. */
export async function POST() {
  try {
    await assertCsrf();
    const user = await requirePlayer();
    enforce('onboard', user.id);
    const campaign = await getCampaign();
    await prisma.campaignUser.updateMany({ where: { campaignId: campaign.id, userId: user.id, onboardedAt: null }, data: { onboardedAt: await getNow() } });
    return ok({ onboarded: true });
  } catch (e) {
    return fail(e);
  }
}
