import { requirePlayer } from '@/lib/auth/session';
import { getChallenge } from '@/lib/services/challenges';
import { enforce } from '@/lib/security/rate-limit';
import { fail, ok } from '@/lib/server/http';
import { runStageParams } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ runId: string; level: string; stage: string }> }) {
  try {
    const { runId, level, stage } = runStageParams.parse(await ctx.params);
    const user = await requirePlayer();
    enforce('read', user.id);
    return ok(await getChallenge(user, runId, level, stage));
  } catch (e) {
    return fail(e);
  }
}
