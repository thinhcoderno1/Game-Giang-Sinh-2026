import { requirePlayer } from '@/lib/auth/session';
import { saveChallengeProgress } from '@/lib/services/challenges';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { fail, ok } from '@/lib/server/http';
import { progressBody, readJson, runStageParams } from '@/lib/server/validation';

/** Tự động lưu tiến độ / chơi lại minigame hiện tại (reset). Không cấp điểm. */
export async function POST(req: Request, ctx: { params: Promise<{ runId: string; level: string; stage: string }> }) {
  try {
    await assertCsrf();
    const { runId, level, stage } = runStageParams.parse(await ctx.params);
    const body = progressBody.parse(await readJson(req));
    const user = await requirePlayer();
    enforce('challengeProgress', user.id);
    return ok(await saveChallengeProgress(user, runId, level, stage, body.state, { reset: body.reset, moves: body.moves }));
  } catch (e) {
    return fail(e);
  }
}
