import { requirePlayer } from '@/lib/auth/session';
import { getRunMap } from '@/lib/services/challenges';
import { enforce } from '@/lib/security/rate-limit';
import { fail, ok } from '@/lib/server/http';
import { uuid } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';

/** Bản đồ lượt chơi: 8 màn × 3 minigame với trạng thái (chỉ chủ lượt chơi xem được) */
export async function GET(_req: Request, ctx: { params: Promise<{ runId: string }> }) {
  try {
    const runId = uuid.parse((await ctx.params).runId);
    const user = await requirePlayer();
    enforce('read', user.id);
    return ok(await getRunMap(user, runId));
  } catch (e) {
    return fail(e);
  }
}
