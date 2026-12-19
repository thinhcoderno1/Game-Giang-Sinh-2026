import { requirePlayer } from '@/lib/auth/session';
import { CONFIG_VERSION } from '@/lib/campaign/definition';
import { getCampaign } from '@/lib/campaign/service';
import { prisma } from '@/lib/db';
import { enforce } from '@/lib/security/rate-limit';
import { fail, ok } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

/** Danh mục quà cuối dành cho người chơi đã đăng nhập. */
export async function GET() {
  try {
    const user = await requirePlayer();
    enforce('read', user.id);
    const c = await getCampaign();
    const prizes = await prisma.rewardDefinition.findMany({
      where: { campaignId: c.id, configVersion: CONFIG_VERSION, sourceType: 'FINAL' },
      orderBy: { sortOrder: 'asc' },
      select: { code: true, name: true, tier: true, conditions: true },
    });
    return ok({ prizes });
  } catch (e) {
    return fail(e);
  }
}
