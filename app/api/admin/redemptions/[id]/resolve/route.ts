import { z } from 'zod';
import { adminMutation } from '@/lib/admin/route';
import { CAN_OPERATE } from '@/lib/admin/rbac';
import { resolveRedemption } from '@/lib/admin/services';
import { readJson, uuid } from '@/lib/server/validation';

const body = z
  .object({
    state: z.enum(['VERIFIED', 'PROCESSING', 'REDEEMED', 'REJECTED']),
    reason: z.string().max(500),
    externalRef: z.string().max(100).optional(),
    voucherCode: z.string().max(64).regex(/^[A-Za-z0-9_-]*$/).optional(),
  })
  .strict();

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return adminMutation(CAN_OPERATE, async (a) => {
    const id = uuid.parse((await ctx.params).id);
    return resolveRedemption(a, id, body.parse(await readJson(req)));
  });
}
