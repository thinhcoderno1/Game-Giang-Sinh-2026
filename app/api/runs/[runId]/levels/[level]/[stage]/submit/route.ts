import { getCurrentSession, requirePlayer } from '@/lib/auth/session';
import { submitChallenge } from '@/lib/services/challenges';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { readJson, runStageParams, submitBody } from '@/lib/server/validation';

/**
 * Nộp trạng thái bảng. Trả { solved:false, feedback } khi chưa đúng (không phải lỗi hệ thống);
 * chỉ khi server kiểm tra solved:true mới cấp điểm.
 */
export async function POST(req: Request, ctx: { params: Promise<{ runId: string; level: string; stage: string }> }) {
  try {
    await assertCsrf();
    const { runId, level, stage } = runStageParams.parse(await ctx.params);
    const body = submitBody.parse(await readJson(req));
    const user = await requirePlayer();
    enforce('challengeSubmit', user.id, (await getRequestMeta()).ipHash);
    return ok(await submitChallenge(user, runId, level, stage, body.state, await getNow(), await getCurrentSession(), body.moves));
  } catch (e) {
    return fail(e);
  }
}
