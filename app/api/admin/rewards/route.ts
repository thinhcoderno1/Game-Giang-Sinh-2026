import type { NextRequest } from 'next/server';
import { adminRead } from '@/lib/admin/route';
import { CAN_READ } from '@/lib/admin/rbac';
import { getOverview, listRewardGrants } from '@/lib/admin/services';

export const dynamic = 'force-dynamic';

/** Quà đã cấp (phân trang) + tồn kho. Chỉ đọc. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  return adminRead(CAN_READ, async (a) => {
    const [grants, overview] = await Promise.all([
      listRewardGrants(a, { source: sp.get('source') ?? undefined, status: sp.get('status') ?? undefined, page: Number(sp.get('page') ?? 1) }),
      getOverview(a),
    ]);
    return { grants, inventory: overview.inventory, byType: overview.rewardsByType };
  });
}
