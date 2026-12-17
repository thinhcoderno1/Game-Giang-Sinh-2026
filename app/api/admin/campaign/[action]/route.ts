import { z } from 'zod';
import { adminMutation } from '@/lib/admin/route';
import { attemptConfigChange, campaignTransition } from '@/lib/admin/services';
import { readJson } from '@/lib/server/validation';

const action = z.enum(['approve', 'activate', 'pause', 'resume', 'end', 'config']);
const body = z.object({ reason: z.string().max(500).optional(), publicNotice: z.string().max(300).optional(), change: z.unknown().optional() }).strict();

/** Vòng đời chiến dịch (OWNER). `config` luôn bị từ chối (CONFIG_LOCKED) — không sửa xác suất/tồn kho qua UI. */
export async function POST(req: Request, ctx: { params: Promise<{ action: string }> }) {
  return adminMutation(['OWNER'], async (a) => {
    const act = action.parse((await ctx.params).action);
    const b = body.parse(await readJson(req));
    if (act === 'config') return attemptConfigChange(a, b.change ?? null);
    return campaignTransition(a, act, { reason: b.reason ?? '', publicNotice: b.publicNotice });
  });
}
