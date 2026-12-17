import { requirePlayer } from '@/lib/auth/session';
import { treasureInfo } from '@/lib/services/rewards';
import { enforce } from '@/lib/security/rate-limit';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { uuid } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ runId: string }> }) {
  try {
    const runId = uuid.parse((await ctx.params).runId);
    const user = await requirePlayer();
    enforce('read', user.id);
    return ok(await treasureInfo(user, runId, await getNow()));
  } catch (e) {
    return fail(e);
  }
}
