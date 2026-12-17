import { requirePlayer } from '@/lib/auth/session';
import { getCampaign } from '@/lib/campaign/service';
import { enforce } from '@/lib/security/rate-limit';
import { publicPrizeTable } from '@/lib/services/rewards';
import { fail, ok } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

/** Bảng quà đầy đủ + tồn kho thật + xác suất — CHỈ sau khi đăng nhập (V2 §6/§7) */
export async function GET() {
  try {
    const user = await requirePlayer();
    enforce('read', user.id);
    const c = await getCampaign();
    return ok({ prizes: await publicPrizeTable(c.id) });
  } catch (e) {
    return fail(e);
  }
}
