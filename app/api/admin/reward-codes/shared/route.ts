import { z } from 'zod';
import { adminMutation } from '@/lib/admin/route';
import { CAN_OPERATE } from '@/lib/admin/rbac';
import { setSharedCode } from '@/lib/admin/reward-codes';
import { readJson } from '@/lib/server/validation';

const body = z.object({ rewardCode: z.string().regex(/^[A-Z0-9_]{2,40}$/), code: z.string().max(64), reason: z.string().max(500) }).strict();

/** Đặt / thay mã chung cho một quà giảm ≤50% */
export async function POST(req: Request) {
  return adminMutation(CAN_OPERATE, async (a) => {
    const b = body.parse(await readJson(req));
    return setSharedCode(a, b.rewardCode, b.code, b.reason);
  });
}
