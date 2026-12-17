import { getCurrentSession, requireVerifiedUser } from '@/lib/auth/session';
import { claimFinal } from '@/lib/services/rewards';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getRequestMeta } from '@/lib/security/request';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { uuid } from '@/lib/server/validation';

/** Nhận quà cuối. Client KHÔNG gửi loại quà; server quyết định. Gọi lại → trả về đúng quà đã cấp. */
export async function POST(_req: Request, ctx: { params: Promise<{ runId: string }> }) {
  try {
    await assertCsrf();
    const runId = uuid.parse((await ctx.params).runId);
    const user = await requireVerifiedUser();
    enforce('claim', user.id, (await getRequestMeta()).ipHash);
    return ok(await claimFinal(user, runId, await getNow(), undefined, await getCurrentSession()));
  } catch (e) {
    return fail(e);
  }
}
