import { getCurrentSession, requirePlayer } from '@/lib/auth/session';
import { startChallenge } from '@/lib/services/challenges';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { runStageParams } from '@/lib/server/validation';

/** Bắt đầu minigame (idempotent) — puzzle sinh ở server bằng seed CSPRNG riêng cho lượt này */
export async function POST(_req: Request, ctx: { params: Promise<{ runId: string; level: string; stage: string }> }) {
  try {
    await assertCsrf();
    const { runId, level, stage } = runStageParams.parse(await ctx.params);
    const user = await requirePlayer();
    enforce('challengeStart', user.id, (await getRequestMeta()).ipHash);
    return ok(await startChallenge(user, runId, level, stage, await getNow(), await getCurrentSession()));
  } catch (e) {
    return fail(e);
  }
}
