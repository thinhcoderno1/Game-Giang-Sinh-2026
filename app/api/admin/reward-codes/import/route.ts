import { z } from 'zod';
import { adminMutation } from '@/lib/admin/route';
import { CAN_OPERATE } from '@/lib/admin/rbac';
import { importUniqueCodes } from '@/lib/admin/reward-codes';
import { readJson } from '@/lib/server/validation';

const body = z.object({ rewardCode: z.string().regex(/^[A-Z0-9_]{2,40}$/), codes: z.string().max(200_000), reason: z.string().max(500) }).strict();

/** Nạp kho mã riêng (mỗi dòng một mã) cho quà giảm ≥60%; tự gán bù cho quà đã trúng chưa có mã */
export async function POST(req: Request) {
  return adminMutation(CAN_OPERATE, async (a) => {
    const b = body.parse(await readJson(req));
    return importUniqueCodes(a, b.rewardCode, b.codes, b.reason);
  });
}
