import { z } from 'zod';
import { adminMutation } from '@/lib/admin/route';
import { CAN_OPERATE } from '@/lib/admin/rbac';
import { createPasswordResetLink } from '@/lib/admin/services';
import { readJson, uuid } from '@/lib/server/validation';

const body = z.object({ reason: z.string().max(500) }).strict();

/** Tạo link đặt lại mật khẩu (hỗ trợ thủ công). Link chỉ trả về một lần trong phản hồi này. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return adminMutation(CAN_OPERATE, async (a) => {
    const id = uuid.parse((await ctx.params).id);
    const b = body.parse(await readJson(req));
    return createPasswordResetLink(a, id, b.reason);
  });
}
