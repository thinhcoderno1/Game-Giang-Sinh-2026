import { z } from 'zod';
import { adminMutation } from '@/lib/admin/route';
import { CAN_OPERATE } from '@/lib/admin/rbac';
import { setParticipantStatus } from '@/lib/admin/services';
import { readJson, uuid } from '@/lib/server/validation';

const body = z.object({ status: z.enum(['ACTIVE', 'BLOCKED', 'REVIEW']), reason: z.string().max(500) }).strict();

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return adminMutation(CAN_OPERATE, async (a) => {
    const id = uuid.parse((await ctx.params).id);
    const b = body.parse(await readJson(req));
    await setParticipantStatus(a, id, b.status, b.reason);
    return { status: b.status };
  });
}
