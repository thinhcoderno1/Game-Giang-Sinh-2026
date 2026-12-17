import { requireVerifiedUser } from '@/lib/auth/session';
import { requestRedemption } from '@/lib/services/rewards';
import { assertCsrf } from '@/lib/security/csrf';
import { enforce } from '@/lib/security/rate-limit';
import { getNow } from '@/lib/server/clock';
import { fail, ok } from '@/lib/server/http';
import { readJson, redeemBody, uuid } from '@/lib/server/validation';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await assertCsrf();
    const id = uuid.parse((await ctx.params).id);
    const body = redeemBody.parse(await readJson(req));
    const user = await requireVerifiedUser();
    enforce('redeem', user.id);
    return ok(await requestRedemption(user, id, body, await getNow()));
  } catch (e) {
    return fail(e);
  }
}
